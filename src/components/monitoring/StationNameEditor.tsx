import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminRenameSystem } from "@/lib/monitoring.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Settings } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

import { renameNocStation } from "@/lib/noc-edit.functions";

export function StationNameEditor({ pw, id, name, nocEditor = false }: { pw: string; id: string; name: string; nocEditor?: boolean }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(name);
  const [password, setPassword] = useState("");
  const [saved, setSaved] = useState(false);
  const save = useServerFn(adminRenameSystem);
  const saveNoc = useServerFn(renameNocStation);
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => nocEditor ? saveNoc({ data: { id, name: value.trim() } }) : save({ data: { pw: pw || password, id, name: value.trim() } }),
    onSuccess: async () => {
      await Promise.all(
        ["admin-systems", "public-systems", "noc"].map((key) =>
          qc.invalidateQueries({ queryKey: [key] }),
        ),
      );
      setOpen(false);
      setPassword("");
      setSaved(true);
    },
  });
  return (
    <>
      <span className="inline-flex shrink-0 items-center">
        {saved && <span role="status" className="sr-only">تم حفظ اسم المحطة</span>}
        <Button
          variant="ghost"
          size="icon"
          type="button"
          aria-label="تغيير اسم المحطة"
          title="تغيير اسم المحطة"
          onClick={() => {
            setValue(name);
            mutation.reset();
            setSaved(false);
            setOpen(true);
          }}
        >
          <Settings aria-hidden="true" />
        </Button>
      </span>
      <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setPassword(""); }}>
        <DialogContent dir="rtl" className="w-[calc(100%-2rem)] max-w-sm rounded-lg">
          <DialogTitle>تغيير اسم المحطة</DialogTitle>
          <DialogDescription>عدّل اسم المحطة ثم احفظه.</DialogDescription>
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <label className="grid gap-2">
        اسم المحطة
        <Input
          aria-label="اسم المحطة"
          value={value}
          maxLength={120}
          required
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {!pw && !nocEditor && (
        <label className="grid gap-2">
          كلمة مرور المسؤول
          <Input
            aria-label="كلمة مرور المسؤول"
            type="password"
            autoComplete="current-password"
            value={password}
            maxLength={200}
            required
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
      )}
      {mutation.isError && <p role="alert">{mutation.error.message}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={!value.trim() || (!nocEditor && !pw && !password) || mutation.isPending}>
          {mutation.isPending ? "جارٍ الحفظ…" : "حفظ اسم المحطة"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={mutation.isPending}
          onClick={() => {
            setPassword("");
            setOpen(false);
          }}
        >
          إلغاء
        </Button>
      </div>
    </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
