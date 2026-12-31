import { scanBill } from "./scanBill";

jest.mock("expo-text-extractor", () => ({ isSupported: true, extractTextFromImage: jest.fn() }));
jest.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: async () => ({ granted: true }),
  launchCameraAsync: async () => { throw new Error("Camera not available"); },
  launchImageLibraryAsync: async () => { throw new Error("busy"); },
}));

it.each([["camera", "Couldn't open the camera. Choose an image instead."], ["library", "Couldn't open your photos. Try again."]] as const)(
  "US-OCR says so when the %s will not open, so the button stops spinning", async (source, message) => {
    await expect(scanBill(2, source)).resolves.toEqual({ ok: false, message });
  });
