import QRCode from "qrcode";

export function qrImage(id: string) {
  return QRCode.toDataURL(`https://vraverify.com/cert/${id}`, { width: 1024, margin: 2 });
}

// On a phone this opens the share sheet, where the image can be saved to Photos or sent to a printer.
export async function saveQR(id: string) {
  const dataUrl = await qrImage(id);
  const name = `${id}.png`;
  const bytes = Uint8Array.from(atob(dataUrl.split(",")[1]), (c) => c.charCodeAt(0));
  const file = new File([bytes], name, { type: "image/png" });

  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = name;
  link.click();
}
