import * as ImagePicker from "expo-image-picker";
import reader from "../modules/bill-text";
import { BillGuess, billRows, parseBill } from "./domain/receipt";

// Take a photo of a bill or pick an image of one and read it on the phone (Apple Vision / Google ML Kit, no network). The native module is loaded lazily, so a build
// from before it was added keeps working and just says so. Returns null when the person cancels.
export type Scan = { ok: true; guess: BillGuess } | { ok: false; message: string };

export async function scanBill(exponent: number, source: "camera" | "library" = "library"): Promise<Scan | null> {
  let ocr: typeof import("expo-text-extractor");
  try { ocr = require("expo-text-extractor"); } catch { return { ok: false, message: "Scanning bills needs the latest version of the app." }; }
  if (!ocr.isSupported) return { ok: false, message: "This phone can't read text from images." };
  if (source === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return { ok: false, message: "Allow camera access in Settings to photograph a bill." };
  const options = { mediaTypes: ["images" as const], quality: 1 };
  let res: ImagePicker.ImagePickerResult;
  try { res = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options); }
  catch { return { ok: false, message: source === "camera" ? "Couldn't open the camera. Choose an image instead." : "Couldn't open your photos. Try again." }; }
  if (res.canceled || !res.assets[0]) return null;
  try {
    // With positions the printed rows can be rebuilt. Older builds only get the text, which on Android comes in blocks of several lines.
    const uri = res.assets[0].uri;
    const lines = reader ? billRows(await reader.read(uri)) : (await ocr.extractTextFromImage(uri)).flatMap((block) => block.split("\n"));
    const guess = parseBill(lines, exponent);
    return guess.amountMinor || guess.title || guess.date ? { ok: true, guess } : { ok: false, message: "Couldn't read this bill. Enter it by hand." };
  } catch {
    return { ok: false, message: "Couldn't read this bill. Enter it by hand." };
  }
}
