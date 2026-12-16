import { afterEach, expect, it, vi } from "vitest";
import { generateKeyPairSync } from "node:crypto";
import { huaweiNumber, huaweiReadingFromFlow } from "@/lib/telemetry/huawei-data";
import { HuaweiClient, huaweiSafeUrl } from "@/lib/telemetry/huawei.server";
afterEach(() => {vi.unstubAllGlobals();vi.unstubAllEnvs();});
it("preserves unknown values and converts only known power units", () => {
 expect(huaweiNumber("2500 W","kW")).toBe(2.5);
 expect(huaweiNumber("0 kW","kW")).toBe(0);
 expect(huaweiNumber("--","kW")).toBeNull();
 expect(huaweiNumber("50 %","kW")).toBeNull();
});
it("does not invent freshness, grid direction or missing measurements", () => {
 const reading=huaweiReadingFromFlow({data:{flow:{nodes:[{name:"neteco.pvms.devTypeLangKey.string",description:{value:"2500 W"}}]}}},undefined);
 expect(reading.ts).toBe("");expect(reading.pvKw).toBe(2.5);expect(reading.gridKw).toBeNull();expect(reading.soc).toBeNull();
});
it("preserves provider measurement time", () => {
 expect(huaweiReadingFromFlow({data:{collectTime:1797264000000}},undefined).ts).toBe("2026-12-14T16:00:00.000Z");
});
it("rejects redirects outside the approved Huawei hosts", () => {
 expect(()=>huaweiSafeUrl("https://attacker.example/collect")).toThrow();
 expect(()=>huaweiSafeUrl("http://eu5.fusionsolar.huawei.com")).toThrow();
 expect(huaweiSafeUrl("https://uni002eu5.fusionsolar.huawei.com/path").hostname).toBe("uni002eu5.fusionsolar.huawei.com");
});
it("stops on a verification challenge without resubmitting credentials", async () => {
 vi.stubEnv("HUAWEI_USERNAME","trial-user");vi.stubEnv("HUAWEI_PASSWORD","test-password");
 const key=generateKeyPairSync("rsa",{modulusLength:2048,publicKeyEncoding:{type:"spki",format:"pem"},privateKeyEncoding:{type:"pkcs8",format:"pem"}});
 const fetchMock=vi.fn(async (url:URL) => {
  if(url.pathname.endsWith("pubkey"))return Response.json({pubKey:key.publicKey,timeStamp:1,version:"1"});
  if(url.pathname.includes("validateUser"))return Response.json({errorCode:411,verifyCodeCreate:true});
  return new Response("ok");
 });vi.stubGlobal("fetch",fetchMock);
 await expect(new HuaweiClient().login()).rejects.toThrow("رمز تحقق");
 expect(fetchMock.mock.calls.filter(([url])=>url.pathname.includes("validateUser"))).toHaveLength(1);
 expect(fetchMock).toHaveBeenCalledTimes(3);
});
it("keeps Huawei station identity distinct from other providers", async () => {
 const {stationBrand,brandLabel}=await import("@/lib/telemetry/types");
 expect(stationBrand("huawei")).toBe("huawei");expect(brandLabel("huawei")).toBe("Huawei");
});
it("continues station pagination even when the provider returns a short page", async () => {
 const client = new HuaweiClient();
 const request=vi.spyOn(client as unknown as { json: (path:string,init:RequestInit)=>Promise<Record<string,unknown>> },"json");
 request.mockResolvedValueOnce({data:{list:[{dn:"plant-1",name:"محطة 1"}],total:2}})
 .mockResolvedValueOnce({data:{list:[{dn:"plant-2",name:"محطة 2"}],total:2}});
 await expect(client.stations()).resolves.toHaveLength(2);
 expect(request).toHaveBeenCalledTimes(2);
});
it("rejects incomplete repeated station pages rather than returning a partial import", async () => {
 const client = new HuaweiClient();
 vi.spyOn(client as unknown as { json: ()=>Promise<Record<string,unknown>> },"json").mockResolvedValue({data:{list:[{dn:"plant-1"}],total:2}});
 await expect(client.stations()).rejects.toThrow("لم تكتمل");
});
