// Messages between the page and the OpenSCAD worker.
export interface ScadJob {
  id: number;
  params: Record<string, unknown>;
  logoSvg: string | null;
}
export interface ScadResult {
  id?: number;
  ok: boolean;
  stl?: Uint8Array | null;
  ms?: number;
  bom?: string;
  errors?: string[];
  log?: string[];
}
