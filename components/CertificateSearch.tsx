"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function CertificateSearch() {
  const [id, setId] = useState("");
  const router = useRouter();

  return (
    <form
      className="mt-10 max-w-lg"
      onSubmit={(e) => {
        e.preventDefault();
        const value = id.trim().toUpperCase();
        if (value) router.push(`/cert/${encodeURIComponent(value)}`);
      }}
    >
      <label htmlFor="certificate-id" className="font-semibold">
        Certificate ID
      </label>
      <div className="mt-3 flex flex-col sm:flex-row gap-3">
        <input
          id="certificate-id"
          className="field"
          placeholder="VRA-SNK-2026-000001"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={id}
          onChange={(e) => setId(e.target.value)}
        />
        <button className="btn btn-main whitespace-nowrap">Check certificate</button>
      </div>
    </form>
  );
}
