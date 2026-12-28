"use client";

import { useState } from "react";

export default function PasswordField() {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <div className="flex justify-between">
        <label htmlFor="password">รหัสผ่าน</label>
        <button
          type="button"
          className="text-silver cursor-pointer px-2 -mr-2"
          onClick={() => setShown(!shown)}
        >
          {shown ? "ซ่อนรหัส" : "แสดงรหัส"}
        </button>
      </div>
      <input
        id="password"
        name="password"
        type={shown ? "text" : "password"}
        className="field mt-2"
        autoComplete="current-password"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
      />
    </div>
  );
}
