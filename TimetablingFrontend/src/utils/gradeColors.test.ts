import { describe, expect, it } from "vitest";
import { getLegendCategories, getSubjectTheme } from "./gradeColors";

describe("gradeColors", () => {
  it("returns empty slot theme for blank or undefined subjects", () => {
    expect(getSubjectTheme(undefined).category).toBe("Horário Vago");
    expect(getSubjectTheme("").category).toBe("Horário Vago");
    expect(getSubjectTheme("   ").category).toBe("Horário Vago");
  });

  it("maps core academic subjects deterministically", () => {
    expect(getSubjectTheme("Matemática").category).toBe("Matemática & Lógica");
    expect(getSubjectTheme("Língua Portuguesa").category).toBe("Linguagens & Comunicação");
    expect(getSubjectTheme("Biologia").category).toBe("Ciências da Natureza");
    expect(getSubjectTheme("Sociologia").category).toBe("Ciências Humanas");
  });

  it("resolves ambiguous keywords with exact priority rules", () => {
    expect(getSubjectTheme("Projetos de TI e Comunicação").category).toBe("Tecnologia & Específica");
    expect(getSubjectTheme("História do Mobiliário").category).toBe("Artes & Design");
    expect(getSubjectTheme("Educação Física").category).toBe("Educação Física & Ergonomia");
    expect(getSubjectTheme("Ergonomia Aplicada").category).toBe("Educação Física & Ergonomia");
  });

  it("handles accent-insensitive matching and fallback theme", () => {
    expect(getSubjectTheme("Programacao Web").category).toBe("Tecnologia & Específica");
    expect(getSubjectTheme("Espacos Efemeros").category).toBe("Artes & Design");
    expect(getSubjectTheme("Disciplina Inédita XYZ").category).toBe("Tecnologia & Específica");
  });

  it("provides 8 legend categories with valid RGB tuples", () => {
    const categories = getLegendCategories();
    expect(categories).toHaveLength(8);
    for (const item of categories) {
      expect(item.name.length).toBeGreaterThan(0);
      expect(item.theme.pdfFill).toHaveLength(3);
      for (const channel of item.theme.pdfFill) {
        expect(channel).toBeGreaterThanOrEqual(0);
        expect(channel).toBeLessThanOrEqual(255);
      }
    }
  });
});
