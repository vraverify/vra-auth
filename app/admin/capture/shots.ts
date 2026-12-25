export type Guide = "side" | "end" | "top" | "label";

export type Shot = { id: string; title: string; hint: string; guide: Guide; flip?: boolean };

// Order here is the order on the certificate.
export const SHOTS: Shot[] = [
  { id: "outer", title: "ด้านนอก", hint: "วางให้พื้นรองเท้าอยู่บนเส้นล่าง ปลายเท้าชี้ซ้าย", guide: "side" },
  { id: "inner", title: "ด้านใน", hint: "หมุนกลับด้าน ปลายเท้าชี้ขวา", guide: "side", flip: true },
  { id: "front", title: "หน้าเท้า", hint: "กล้องระดับเดียวกับรองเท้า ให้อยู่กลางกรอบ", guide: "end" },
  { id: "heel", title: "ส้น", hint: "ให้เห็นโลโก้และตะเข็บส้นชัด", guide: "end" },
  { id: "top", title: "ด้านบน", hint: "ถ่ายตรงลงมา ปลายเท้าชี้ขึ้น", guide: "top" },
  { id: "sole", title: "พื้นรองเท้า", hint: "หงายพื้นขึ้น ถ่ายตรงลงมา", guide: "top" },
  { id: "tag-left", title: "ป้ายไซซ์ข้างซ้าย", hint: "ตัวหนังสือต้องอ่านออก ถ้าเบลอให้ใช้กล้อง iPhone", guide: "label" },
  { id: "tag-right", title: "ป้ายไซซ์ข้างขวา", hint: "ตัวหนังสือต้องอ่านออก ถ้าเบลอให้ใช้กล้อง iPhone", guide: "label" },
  { id: "box", title: "ป้ายกล่อง", hint: "ให้เห็นรหัสรุ่นและไซซ์ครบ ไม่ติดชื่อหรือที่อยู่ลูกค้า", guide: "label" },
];
