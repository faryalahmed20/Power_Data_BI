import { jsPDF } from "jspdf";
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from "docx";

// ─── Shared helpers ────────────────────────────────────────────────────────────

const fmtDate = (dateStr) => {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short", day: "numeric", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
};

const today = () => new Date().toISOString().slice(0, 10);

// Strip **bold** markdown markers to plain text
const stripMarkdown = (text) => text.replace(/\*\*(.*?)\*\*/g, "$1");

// ─── PDF Export ────────────────────────────────────────────────────────────────

export function downloadAsPdf(data) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const BRAND = [45, 45, 126];   // #2D2D7E
  const GRAY  = [100, 100, 100];
  const BLACK = [30, 30, 30];

  // Auto page-break helper
  const ensureSpace = (needed = 24) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  // Section heading
  const sectionHeading = (label, color = BRAND) => {
    ensureSpace(32);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...color);
    doc.text(label.toUpperCase(), margin, y);
    y += 4;
    doc.setDrawColor(180, 180, 210);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  // Wrapped paragraph
  const paragraph = (text, indent = 0, fontSize = 10) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(fontSize);
    doc.setTextColor(...BLACK);
    const lines = doc.splitTextToSize(stripMarkdown(text), contentWidth - indent);
    lines.forEach((line) => {
      ensureSpace(14);
      doc.text(line, margin + indent, y);
      y += 13;
    });
    y += 4;
  };

  // ── Title ──
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...BRAND);
  doc.text("Executive Summary", margin, y);
  y += 22;

  if (data.generated_at) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...GRAY);
    doc.text(`Generated: ${fmtDate(data.generated_at)}`, margin, y);
    y += 20;
  }

  doc.setDrawColor(200, 200, 220);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  // ── Overall Outlook ──
  if (data.overall_outlook) {
    sectionHeading("Overall Outlook");
    paragraph(data.overall_outlook);
    y += 4;
  }

  // ── Key Findings ──
  if (data.key_findings?.length > 0) {
    sectionHeading("Key Findings");
    data.key_findings.forEach((finding, i) => {
      paragraph(`${i + 1}.  ${finding}`, 8);
    });
    y += 4;
  }

  // ── Positives ──
  if (data.positives?.length > 0) {
    sectionHeading("Positives", [22, 101, 52]); // green
    data.positives.forEach((item) => {
      paragraph(`•  ${item}`, 8);
    });
    y += 4;
  }

  // ── Concerns ──
  if (data.concerns?.length > 0) {
    sectionHeading("Concerns", [133, 77, 14]); // amber
    data.concerns.forEach((item) => {
      paragraph(`•  ${item}`, 8);
    });
    y += 4;
  }

  // ── Recommendations ──
  if (data.recommendations?.length > 0) {
    sectionHeading("Recommendations", [30, 167, 222]); // accent blue
    data.recommendations.forEach((rec, i) => {
      paragraph(`${i + 1}.  ${rec}`, 8);
    });
    y += 4;
  }

  // ── Data Sources ──
  if (data.data_sources) {
    const ds = data.data_sources;
    const hasAny =
      ds.ai_insights_date || ds.causal_analysis_date || ds.trend_questions_count !== undefined;
    if (hasAny) {
      sectionHeading("Data Sources");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...GRAY);
      if (ds.ai_insights_date) {
        ensureSpace(14);
        doc.text("AI Insights:", margin + 8, y);
        doc.setTextColor(...BLACK);
        doc.text(fmtDate(ds.ai_insights_date), margin + 120, y);
        doc.setTextColor(...GRAY);
        y += 14;
      }
      if (ds.causal_analysis_date) {
        ensureSpace(14);
        doc.text("Causal Analysis:", margin + 8, y);
        doc.setTextColor(...BLACK);
        doc.text(fmtDate(ds.causal_analysis_date), margin + 120, y);
        doc.setTextColor(...GRAY);
        y += 14;
      }
      if (ds.trend_questions_count !== undefined) {
        ensureSpace(14);
        doc.text("Trend Questions:", margin + 8, y);
        doc.setTextColor(...BLACK);
        doc.text(String(ds.trend_questions_count), margin + 120, y);
        y += 14;
      }
      y += 8;
    }
  }

  // ── Footer ──
  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRAY);
    doc.text(`Exported on ${today()}`, margin, pageHeight - 20);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 20, { align: "right" });
  }

  doc.save(`executive-summary-${today()}.pdf`);
}

// ─── Word (DOCX) Export ────────────────────────────────────────────────────────

export async function downloadAsDocx(data) {
  const children = [];

  // Title
  children.push(
    new Paragraph({
      text: "Executive Summary",
      heading: HeadingLevel.HEADING_1,
    })
  );

  // Generated date
  if (data.generated_at) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Generated: ${fmtDate(data.generated_at)}`,
            italics: true,
            color: "888888",
            size: 18,
          }),
        ],
        spacing: { after: 200 },
      })
    );
  }

  const heading2 = (text) =>
    new Paragraph({ text, heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 80 } });

  const bodyParagraph = (text) =>
    new Paragraph({
      children: [new TextRun({ text: stripMarkdown(text), size: 22 })],
      spacing: { after: 100 },
    });

  const bulletItem = (text) =>
    new Paragraph({
      children: [new TextRun({ text: stripMarkdown(text), size: 22 })],
      bullet: { level: 0 },
      spacing: { after: 80 },
    });

  const numberedItem = (text, num) =>
    new Paragraph({
      children: [new TextRun({ text: `${num}. ${stripMarkdown(text)}`, size: 22 })],
      spacing: { after: 80 },
    });

  // Overall Outlook
  if (data.overall_outlook) {
    children.push(heading2("Overall Outlook"));
    children.push(bodyParagraph(data.overall_outlook));
  }

  // Key Findings
  if (data.key_findings?.length > 0) {
    children.push(heading2("Key Findings"));
    data.key_findings.forEach((f, i) => children.push(numberedItem(f, i + 1)));
  }

  // Positives
  if (data.positives?.length > 0) {
    children.push(heading2("Positives"));
    data.positives.forEach((p) => children.push(bulletItem(p)));
  }

  // Concerns
  if (data.concerns?.length > 0) {
    children.push(heading2("Concerns"));
    data.concerns.forEach((c) => children.push(bulletItem(c)));
  }

  // Recommendations
  if (data.recommendations?.length > 0) {
    children.push(heading2("Recommendations"));
    data.recommendations.forEach((r, i) => children.push(numberedItem(r, i + 1)));
  }

  // Data Sources
  if (data.data_sources) {
    const ds = data.data_sources;
    const lines = [];
    if (ds.ai_insights_date) lines.push(`AI Insights: ${fmtDate(ds.ai_insights_date)}`);
    if (ds.causal_analysis_date) lines.push(`Causal Analysis: ${fmtDate(ds.causal_analysis_date)}`);
    if (ds.trend_questions_count !== undefined) lines.push(`Trend Questions: ${ds.trend_questions_count}`);
    if (lines.length > 0) {
      children.push(heading2("Data Sources"));
      lines.forEach((l) => children.push(bodyParagraph(l)));
    }
  }

  // Footer paragraph
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `Exported on ${today()}`,
          italics: true,
          color: "888888",
          size: 18,
        }),
      ],
      alignment: AlignmentType.RIGHT,
      spacing: { before: 400 },
    })
  );

  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `executive-summary-${today()}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
