/** Quanto lavora la scheda video per un fotogramma, senza fermarla per chiederglielo. */
export class Cronometro {
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private aperto: WebGLQuery | null = null;
  private attesa: WebGLQuery[] = [];
  private tempi: number[] = [];

  constructor(private gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as typeof this.ext;
  }
  via(): void {
    const { gl, ext } = this;
    if (!ext || this.attesa.length > 8) return;
    this.aperto = gl.createQuery();
    if (this.aperto) gl.beginQuery(ext.TIME_ELAPSED_EXT, this.aperto);
  }
  stop(): void {
    const { gl, ext } = this;
    if (!ext) return;
    if (this.aperto) {
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      this.attesa.push(this.aperto);
      this.aperto = null;
    }
    const guasto = gl.getParameter(ext.GPU_DISJOINT_EXT) as boolean;
    while (this.attesa.length && gl.getQueryParameter(this.attesa[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = this.attesa.shift()!;
      if (!guasto) this.tempi.push((gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6);
      gl.deleteQuery(q);
    }
  }
  /** Il tempo tipico dall'ultima volta, in millisecondi. Niente, se la scheda non lo dice. */
  mediana(): number | null {
    const t = this.tempi.sort((a, b) => a - b);
    this.tempi = [];
    return t.length > 20 ? t[t.length >> 1] : null;
  }
}
