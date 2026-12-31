import { requireOptionalNativeModule } from "expo";
import type { BillPiece } from "../../src/domain/receipt";

// Reads the text on a picture and says where each piece sits (Apple Vision / Google ML Kit, on the phone). Null in a build made before this module.
export default requireOptionalNativeModule<{ read(uri: string): Promise<BillPiece[]> }>("BillText");
