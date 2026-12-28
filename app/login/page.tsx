import { safeNext } from "@/lib/session";
import PasswordField from "./PasswordField";

export const metadata = { title: "VRA หลังบ้าน", robots: { index: false } };

const ERRORS: Record<string, string> = {
  wrong: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง",
  setup: "เว็บยังตั้งค่าไม่ครบ ตรวจตัวแปร ADMIN_USER, ADMIN_PASSWORD และ SUPABASE_SERVICE_ROLE_KEY ใน Vercel",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;

  // A plain form post, so the iPhone recognises it and offers to save the password.
  return (
    <main className="mx-auto max-w-sm px-5 pt-10 pb-24">
      <h1 className="wide text-3xl">เข้าหลังบ้าน</h1>
      <form method="post" action="/login/submit" className="mt-8 space-y-5">
        <input type="hidden" name="next" value={next} />
        {error && (
          <p role="alert" className="text-fail">
            {error}
          </p>
        )}
        <div>
          <label htmlFor="username">ชื่อผู้ใช้</label>
          <input
            id="username"
            name="username"
            className="field mt-2"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
          />
        </div>
        <PasswordField />
        <button className="btn btn-main w-full">เข้าสู่ระบบ</button>
      </form>
    </main>
  );
}
