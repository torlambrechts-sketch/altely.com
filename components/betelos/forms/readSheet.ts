// A picked file as text for the import boxes: CSV as is, Excel (.xlsx) through lib/domain/xlsx (first sheet, tab-separated).
import { xlsxRows, rowsToTsv } from "@/lib/domain/xlsx";

const inflate = async (data: Uint8Array) => new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());

export async function readSheet(f: File): Promise<string> {
  if (!/\.xlsx$/i.test(f.name)) return f.text();
  return rowsToTsv(await xlsxRows(new Uint8Array(await f.arrayBuffer()), inflate));
}
export const SHEET_ACCEPT = ".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
