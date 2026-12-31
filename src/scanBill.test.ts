import { scanBill } from "./scanBill";

const mockText = jest.fn();
let mockPieces: unknown[] | null = null;
jest.mock("../modules/bill-text", () => ({ __esModule: true, get default() { return mockPieces && { read: async () => mockPieces }; } }));
jest.mock("expo-text-extractor", () => ({ isSupported: true, extractTextFromImage: (uri: string) => mockText(uri) }));
let mockLaunch = async (): Promise<unknown> => { throw new Error("busy"); };
jest.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: async () => ({ granted: true }),
  launchCameraAsync: async () => { throw new Error("Camera not available"); },
  launchImageLibraryAsync: () => mockLaunch(),
}));

it.each([["camera", "Couldn't open the camera. Choose an image instead."], ["library", "Couldn't open your photos. Try again."]] as const)(
  "US-OCR says so when the %s will not open, so the button stops spinning", async (source, message) => {
    await expect(scanBill(2, source)).resolves.toEqual({ ok: false, message });
  });

const picked = async () => ({ canceled: false, assets: [{ uri: "file://bill.jpg" }] });

it("US-OCR puts a name and its price back on one row using where they sit", async () => {
  mockLaunch = picked;
  const at = (text: string, x: number, y: number) => ({ text, x, y, h: 0.02, slope: 0 });
  mockPieces = [at("Cafe Mango", 0.3, 0.1), at("Dosa", 0.1, 0.3), at("Coffee", 0.1, 0.35), at("120.00", 0.7, 0.3), at("40.00", 0.7, 0.35), at("Total 160.00", 0.1, 0.5)];
  await expect(scanBill(2, "library")).resolves.toMatchObject({ guess: { amountMinor: 16000, items: [{ name: "Dosa", amountMinor: 12000 }, { name: "Coffee", amountMinor: 4000 }] } });
});

it("US-OCR in a build without positions, splits blocks of text into lines", async () => {
  mockLaunch = picked;
  mockPieces = null;
  mockText.mockResolvedValue(["Cafe Mango", "Dosa 120.00\nTotal 120.00"]);
  await expect(scanBill(2, "library")).resolves.toMatchObject({ guess: { title: "Cafe Mango", amountMinor: 12000, items: [{ name: "Dosa", amountMinor: 12000 }] } });
});
