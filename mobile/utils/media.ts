import { Platform } from "react-native";

/** Read a local file (or blob: URL on web) as base64, without the data: prefix. */
export async function fileToBase64(uri: string): Promise<string> {
  if (uri.startsWith("data:")) return uri.split(",", 2)[1] || "";
  if (Platform.OS === "web") {
    const blob = await (await fetch(uri)).blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",", 2)[1] || "");
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }
  const { File } = require("expo-file-system");
  return await new File(uri).base64();
}

/** Shrink a photo to ~1024 px wide JPEG and return base64 (keeps uploads small on mobile data). */
export async function photoForUpload(uri: string): Promise<{ base64: string; uri: string }> {
  try {
    const { ImageManipulator, SaveFormat } = require("expo-image-manipulator");
    const ref = await ImageManipulator.manipulate(uri).resize({ width: 1024 }).renderAsync();
    const out = await ref.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
    if (out.base64) return { base64: out.base64, uri: out.uri };
  } catch {
    // fall back to the original file
  }
  return { base64: await fileToBase64(uri), uri };
}

/** File extension for the audio the recorder wrote ("m4a" on phones, "webm" in browsers). */
export function audioFormat(uri: string | null | undefined): string {
  if (Platform.OS === "web") return "webm";
  const m = (uri || "").match(/\.(\w{2,4})(?:\?|$)/);
  return m ? m[1].toLowerCase() : "m4a";
}
