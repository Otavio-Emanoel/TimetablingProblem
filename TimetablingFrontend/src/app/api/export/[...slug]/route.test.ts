import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

function makeRequest(path: string): NextRequest {
  return new NextRequest(`http://localhost:3000/api/export/${path}`);
}

describe("GET /api/export/[...slug]", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("proxies valid PDF and CSV export routes with upstream headers", async () => {
    const payload = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(payload, {
        status: 200,
        headers: {
          "content-type": "application/pdf",
          "content-disposition": 'attachment; filename="grades_professores.pdf"',
        },
      })
    );

    const res = await GET(makeRequest("pdf/professores"), {
      params: Promise.resolve({ slug: ["pdf", "professores"] }),
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toContain("grades_professores.pdf");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = new Uint8Array(await res.arrayBuffer());
    expect(Array.from(body)).toEqual(Array.from(payload));
  });

  it("supports pdf/todas and csv/turma/{id}", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response("pdf-bytes", {
          status: 200,
          headers: { "content-type": "application/pdf" },
        })
      )
      .mockResolvedValueOnce(
        new Response("col1,col2\n", {
          status: 200,
          headers: { "content-type": "text/csv; charset=utf-8" },
        })
      );

    const pdfRes = await GET(makeRequest("pdf/todas"), {
      params: Promise.resolve({ slug: ["pdf", "todas"] }),
    });
    const csvRes = await GET(makeRequest("csv/turma/12"), {
      params: Promise.resolve({ slug: ["csv", "turma", "12"] }),
    });

    expect(pdfRes.status).toBe(200);
    expect(csvRes.status).toBe(200);
    expect(fetchMock).toHaveBeenNthCalledWith(1, expect.stringContaining("/api/export/pdf/todas"), {
      cache: "no-store",
    });
    expect(fetchMock).toHaveBeenNthCalledWith(2, expect.stringContaining("/api/export/csv/turma/12"), {
      cache: "no-store",
    });
  });

  it("rejects invalid or disallowed export paths with 400", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const res = await GET(makeRequest("pdf/../../etc/passwd"), {
      params: Promise.resolve({ slug: ["pdf", "..", "etc", "passwd"] }),
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Rota de exportacao invalida" });
  });

  it("extracts and forwards upstream JSON error messages", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ message: "Turma nao encontrada" }), {
        status: 404,
        headers: { "content-type": "application/json" },
      })
    );

    const res = await GET(makeRequest("pdf/turma/999"), {
      params: Promise.resolve({ slug: ["pdf", "turma", "999"] }),
    });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Turma nao encontrada" });
  });

  it("returns 502 with clean error message when backend fetch throws", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("ECONNREFUSED"));

    const res = await GET(makeRequest("pdf/todas"), {
      params: Promise.resolve({ slug: ["pdf", "todas"] }),
    });

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "Backend indisponivel para exportacao" });
  });
});
