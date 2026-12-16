import { randomBytes } from "node:crypto";
import { huaweiObject, huaweiNumber, huaweiReadingFromFlow, type HuaweiRow } from "./huawei-data";
import type { Reading } from "./types";
const HOST = "https://eu5.fusionsolar.huawei.com";
const SERVICE = "/unisess/v1/auth?service=%2Fnetecowebext%2Fhome%2Findex.html";
const allowedHosts = new Set(["uni002eu5.fusionsolar.huawei.com", "eu5.fusionsolar.huawei.com"]);
export function huaweiSafeUrl(value: string, base = HOST): URL {
  const url = new URL(value, base);
  if (url.protocol !== "https:" || !allowedHosts.has(url.hostname) || url.port || url.username || url.password)
    throw new Error("رفض تحويل الدخول خارج خادم هواوي المحدد");
  return url;
}
/** Request-scoped session only. Never expose cookies, tokens, credentials or provider bodies. */
export class HuaweiClient {
  private cookies = new Map<string, Map<string, string>>();
  private base = HOST;
  private csrf = "";
  private async request(value: string, init: RequestInit = {}): Promise<Response> {
    const url = huaweiSafeUrl(value, this.base);
    const jar = this.cookies.get("fusionsolar.huawei.com") ?? new Map<string, string>();
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    if (jar.size) headers.set("Cookie", [...jar].map(([k,v]) => `${k}=${v}`).join("; "));
    const res = await fetch(url, { ...init, headers, redirect: "manual", signal: AbortSignal.timeout(20_000) });
    for (const cookie of res.headers.getSetCookie()) {
      const pair = cookie.split(";", 1)[0] ?? "";
      const i = pair.indexOf("=");
      if (i > 0) jar.set(pair.slice(0,i), pair.slice(i+1));
    }
    this.cookies.set("fusionsolar.huawei.com", jar);
    return res;
  }
  private async json(path: string, init: RequestInit = {}): Promise<HuaweiRow> {
    const res = await this.request(path, init);
    if (!res.ok) throw new Error(`تعذر اتصال هواوي (${res.status})`);
    try { return huaweiObject(await res.json()); } catch { throw new Error("أعادت هواوي صفحة دخول بدلاً من البيانات"); }
  }
  async login(): Promise<void> {
    const user = process.env["HUAWEI_USERNAME"], password = process.env["HUAWEI_PASSWORD"];
    if (!user || !password) throw new Error("أضف بيانات مستخدم هواوي في الحقول الآمنة أولاً");
    const service = encodeURIComponent(SERVICE);
    const loginPage = `${HOST}/unisso/login.action?service=${service}`;
    await this.request(loginPage);
    const key = await this.json(`${HOST}/unisso/pubkey`);
    if (typeof key["pubKey"] !== "string" || key["timeStamp"] == null || key["version"] == null)
      throw new Error("تعذر الحصول على إعدادات دخول هواوي");
    const der = Uint8Array.from(atob(key["pubKey"].replace(/-----[^-]+-----|\s/g, "")), c => c.charCodeAt(0));
    const publicKey = await crypto.subtle.importKey("spki", der, {name:"RSA-OAEP",hash:"SHA-384"}, false, ["encrypt"]);
    const ciphertext = await crypto.subtle.encrypt({name:"RSA-OAEP"}, publicKey, new TextEncoder().encode(password));
    const encrypted = btoa(String.fromCharCode(...new Uint8Array(ciphertext))) + String(key["version"]);
    // One credential submission only: never retry rejection or solve/bypass CAPTCHA.
    const result = await this.json(`${HOST}/unisso/v3/validateUser.action?timeStamp=${encodeURIComponent(String(key["timeStamp"]))}&nonce=${randomBytes(16).toString("hex")}&service=${service}`, {
      method: "POST", headers: { "Content-Type": "application/json", Origin: HOST, Referer: loginPage, "X-Requested-With": "XMLHttpRequest" },
      body: JSON.stringify({ organizationName: "", username: encodeURIComponent(user), password: encrypted, multiRegionName: "", verifycode: "" }),
    });
    if (String(result["errorCode"]) === "411" || result["verifyCodeCreate"])
      throw new Error("هواوي تطلب رمز تحقق؛ توقفت التجربة دون تجاوز الحماية. استخدم حساب الربط الرسمي للاستمرار");
    const multi = result["respMultiRegionName"];
    const target = Array.isArray(multi) ? multi[1] : result["redirectURL"];
    if (typeof target !== "string" || !target) throw new Error("رفضت هواوي الدخول؛ تحقق من تفعيل المستخدم وبياناته وصلاحياته");
    const url = huaweiSafeUrl(target);
    const response = await this.request(url.href);
    if (response.status !== 200 && response.status !== 302) throw new Error("تعذر إكمال تحويل دخول هواوي");
    const location = response.headers.get("location");
    this.base = location ? huaweiSafeUrl(location, url.origin).origin : url.origin;
    const keep = await this.json("/rest/dpcloud/auth/v1/keep-alive");
    if (typeof keep["payload"] !== "string" || !keep["payload"]) throw new Error("لم تكتمل جلسة هواوي");
    this.csrf = keep["payload"];
  }
  async stations(): Promise<{ id: string; name: string; capacityKwp: number | null; collectedAt: unknown }[]> {
    const out = new Map<string, { id: string; name: string; capacityKwp: number | null; collectedAt: unknown }>();
    for (let page=1; page<=50; page++) {
      const result = await this.json("/rest/pvms/web/station/v1/station/station-list", {
        method:"POST", headers:{ "Content-Type":"application/json", Roarand:this.csrf },
        body:JSON.stringify({curPage:page,pageSize:100,gridConnectedTime:"",queryTime:Date.now(),timeZone:3,sortId:"createTime",sortDir:"DESC",locale:"en_US"}),
      });
      const data = huaweiObject(result["data"]);
      if (result["success"] === false || !Array.isArray(data["list"])) throw new Error("تعذر جلب قائمة محطات هواوي؛ تحقق من صلاحيات المستخدم");
      const rows = data["list"].map(huaweiObject);
      const before = out.size;
      for (const row of rows) {
        if (typeof row["dn"] !== "string" || !row["dn"]) continue;
        out.set(row["dn"], {id:row["dn"],name:String(row["name"] ?? row["dn"]),capacityKwp:huaweiNumber(row["installedCapacity"],"kWp"),collectedAt:row["collectTime"]});
      }
      if (rows.length === 0 || (Number(data["total"]) > 0 && out.size >= Number(data["total"]))) return [...out.values()];
      if (before === out.size || page === 50) throw new Error("لم تكتمل قائمة محطات هواوي؛ لم يتم حفظ قائمة جزئية");
    }
    return [...out.values()];
  }
  async reading(id: string, collectedAt?: unknown): Promise<Reading> {
    const data = await this.json(`/rest/pvms/web/station/v2/overview/energy-flow?stationDn=${encodeURIComponent(id)}`, {headers:{Roarand:this.csrf}});
    if (data["success"] === false) throw new Error("تعذر جلب قراءات هواوي");
    return huaweiReadingFromFlow(data, collectedAt);
  }
}
export async function huaweiSync() {
  const client = new HuaweiClient();
  await client.login();
  const stations = await client.stations();
  const { supabaseAdmin: db } = await import("@/lib/db.server");
  const { data: existing, error } = await db.from("monitored_systems").select("id,station_id").eq("brand","huawei");
  if (error) throw new Error("تعذر قراءة المحطات المحفوظة");
  const known = new Map((existing ?? []).map(s=>[s.station_id,s.id]));
  let added=0, readings=0, missing=0;
  for (const station of stations) {
    let id = known.get(station.id);
    if (!id) {
      const saved = await db.from("monitored_systems").upsert({brand:"huawei",station_id:station.id,customer_name:station.name,customer_phone:"",serial:"",active:true}, {onConflict:"brand,station_id",ignoreDuplicates:true}).select("id").maybeSingle();
      if (saved.error) throw new Error("تعذر حفظ محطة هواوي");
      id = saved.data?.id;
      if (id) added++;
    }
    if (!id) { missing++; continue; }
    try {
      const reading = await client.reading(station.id,station.collectedAt);
      if (!reading.ts || [reading.pvKw,reading.loadKw,reading.soc].every(v=>v == null)) {missing++;continue;}
      const saved = await db.from("system_readings").upsert({system_id:id,ts:reading.ts,pv_kw:reading.pvKw,load_kw:reading.loadKw,grid_kw:reading.gridKw,soc:reading.soc,battery_v:null,day_pv_kwh:null,fault_codes:[]},{onConflict:"system_id,ts"});
      if (saved.error) throw new Error("تعذر حفظ القراءة");
      const updated = await db.from("monitored_systems").update({last_seen_at:reading.ts}).eq("id",id);
      if (updated.error) throw new Error("تعذر تحديث وقت القراءة");
      readings++;
    } catch {missing++;}
  }
  return {total:stations.length,added,readings,missing};
}
