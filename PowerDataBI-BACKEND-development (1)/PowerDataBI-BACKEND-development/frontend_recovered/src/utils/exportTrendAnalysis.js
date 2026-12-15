import { jsPDF } from "jspdf";

const BRAND_PRIMARY = [45, 45, 126];
const BRAND_ACCENT = [99, 102, 241];
const BRAND_SOFT = [238, 242, 255];
const TEXT_DARK = [31, 41, 55];
const TEXT_MUTED = [107, 114, 128];
const BORDER_LIGHT = [229, 231, 235];
const PAGE_BG = [249, 250, 251];

const LOGO_PATH = "/Power Data BI_Logo-02.svg";

const today = () => new Date().toISOString().slice(0, 10);

const formatDateTime = (dateStr) => {
  if (!dateStr) return "N/A";
  try {
    return new Date(dateStr).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(dateStr);
  }
};

function normalizeUnbalancedBold(text) {
  if (!text) return "";

  let normalized = text;
  normalized = normalized.replace(/^([^*\n][^:\n]*?):\*\*\s*/, "**$1:** ");
  normalized = normalized.replace(/^([^*\n]+?)\*\*(?=\s*[,.;:!?])/, "**$1**");

  return normalized;
}

function toPlainText(value) {
  if (value === null || value === undefined) return "";
  return normalizeUnbalancedBold(String(value))
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\u202f/g, " ");
}

function drawFallbackLogoMark(doc, x, y) {
  doc.setFillColor(...BRAND_PRIMARY);
  doc.circle(x + 4, y, 2.3, "F");
  doc.setFillColor(...BRAND_ACCENT);
  doc.circle(x + 8.8, y, 2.3, "F");
  doc.setFillColor(30, 167, 222);
  doc.circle(x + 6.4, y + 3.9, 2.3, "F");
}

async function loadSvgAsPng(path) {
  try {
    const response = await fetch(path);
    if (!response.ok) return null;

    const svgText = await response.text();
    const blob = new Blob([svgText], { type: "image/svg+xml" });
    const blobUrl = URL.createObjectURL(blob);

    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = blobUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth || 565;
    canvas.height = image.naturalHeight || 495;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      URL.revokeObjectURL(blobUrl);
      return null;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(blobUrl);

    return {
      dataUrl: canvas.toDataURL("image/png"),
      width: canvas.width,
      height: canvas.height,
    };
  } catch {
    return null;
  }
}

export async function downloadTrendAnalysisPdf(result, question = "") {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const logo = await loadSvgAsPng(LOGO_PATH);

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 46;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 62;
  const continuationHeaderY = 36;

  let y = margin;

  const drawPageBackground = () => {
    doc.setFillColor(...PAGE_BG);
    doc.rect(0, 0, pageWidth, pageHeight, "F");
  };

  const drawContinuationHeader = () => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...BRAND_PRIMARY);
    doc.text("Trend Analysis Report", margin, continuationHeaderY);

    doc.setDrawColor(...BORDER_LIGHT);
    doc.line(
      margin,
      continuationHeaderY + 10,
      pageWidth - margin,
      continuationHeaderY + 10,
    );
    y = continuationHeaderY + 28;
  };

  const ensureSpace = (needed = 24) => {
    if (y + needed > bottomLimit) {
      doc.addPage();
      drawPageBackground();
      drawContinuationHeader();
    }
  };

  const writeParagraph = (text, options = {}) => {
    const {
      fontSize = 10.5,
      color = TEXT_DARK,
      lineHeight = 14,
      indent = 0,
      width = contentWidth,
      bottomGap = 10,
    } = options;

    const clean = toPlainText(text);
    if (!clean) return;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);

    const lines = doc.splitTextToSize(clean, width - indent);
    lines.forEach((line) => {
      ensureSpace(lineHeight + 4);
      doc.text(line, margin + indent, y);
      y += lineHeight;
    });

    y += bottomGap;
  };

  const drawSectionHeader = (label, color = BRAND_PRIMARY) => {
    ensureSpace(40);

    doc.setFillColor(...color);
    doc.roundedRect(margin, y - 11, 5, 22, 2, 2, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12.5);
    doc.setTextColor(...color);
    doc.text(label, margin + 14, y + 4);

    y += 17;
    doc.setDrawColor(...BORDER_LIGHT);
    doc.line(margin, y, pageWidth - margin, y);
    y += 15;
  };

  const drawNumberedCards = (items, badgeColor) => {
    items.forEach((item, index) => {
      const clean = toPlainText(item);
      const lines = doc.splitTextToSize(clean, contentWidth - 38);
      const rowHeight = Math.max(30, lines.length * 14 + 10);
      ensureSpace(rowHeight + 10);

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...BORDER_LIGHT);
      doc.roundedRect(margin, y - 12, contentWidth, rowHeight, 8, 8, "FD");

      doc.setFillColor(...badgeColor);
      doc.circle(margin + 13, y + 2, 8.5, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(255, 255, 255);
      doc.text(String(index + 1), margin + 13, y + 5, { align: "center" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(...TEXT_DARK);
      doc.text(lines, margin + 28, y + 6);

      y += rowHeight + 9;
    });
  };

  const drawMetrics = (metrics) => {
    const entries = Object.entries(metrics || {});
    if (entries.length === 0) return;

    drawSectionHeader("Key Metrics", [79, 70, 229]);

    const keyColWidth = contentWidth * 0.47;
    const valueX = margin + keyColWidth + 12;
    const valueColWidth = contentWidth - keyColWidth - 20;

    entries.forEach(([key, value], index) => {
      const keyText = toPlainText(key).replace(/^-\s*/, "");
      const valueText = toPlainText(value);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      const keyLines = doc.splitTextToSize(keyText, keyColWidth - 16);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      const valueLines = doc.splitTextToSize(valueText, valueColWidth);

      const lineCount = Math.max(keyLines.length, valueLines.length);
      const rowHeight = Math.max(30, lineCount * 14 + 10);
      ensureSpace(rowHeight + 6);

      const rowBg = index % 2 === 0 ? [255, 255, 255] : [248, 250, 252];
      doc.setFillColor(...rowBg);
      doc.setDrawColor(...BORDER_LIGHT);
      doc.roundedRect(margin, y - 11, contentWidth, rowHeight, 6, 6, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...TEXT_MUTED);
      doc.text(keyLines, margin + 10, y + 2);

      doc.setDrawColor(240, 242, 245);
      doc.line(
        margin + keyColWidth,
        y - 8,
        margin + keyColWidth,
        y + rowHeight - 14,
      );

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(...TEXT_DARK);
      doc.text(valueLines, valueX, y + 2);

      y += rowHeight + 6;
    });

    y += 4;
  };

  const drawCoverHeader = () => {
    doc.setFillColor(...BRAND_PRIMARY);
    doc.rect(0, 0, pageWidth, 112, "F");

    doc.setFillColor(...BRAND_ACCENT);
    doc.rect(0, 112, pageWidth, 4, "F");

    if (logo?.dataUrl) {
      const maxW = 90;
      const maxH = 76;
      const ratio = logo.width / logo.height;
      const h = Math.min(maxH, maxW / ratio);
      const w = h * ratio;
      doc.addImage(logo.dataUrl, "PNG", pageWidth - margin - w, 18, w, h);
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(23);
    doc.setTextColor(255, 255, 255);
    doc.text("Trend Analysis Report", margin, 44);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.text(
      `Generated: ${formatDateTime(result?.metadata?.analysis_date)}`,
      margin,
      66,
    );

    doc.setFontSize(10);
    doc.setTextColor(225, 231, 255);
    doc.text("Prepared for business decision support", margin, 84);

    y = 140;

    if (question) {
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(199, 210, 254);
      doc.roundedRect(margin, y, contentWidth, 58, 10, 10, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(...BRAND_PRIMARY);
      doc.text("Question Asked", margin + 14, y + 20);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(...TEXT_DARK);
      const qLines = doc.splitTextToSize(
        toPlainText(question),
        contentWidth - 28,
      );
      doc.text(qLines.slice(0, 2), margin + 14, y + 38);

      y += 78;
    }
  };

  drawPageBackground();
  drawCoverHeader();

  if (result?.general_observation) {
    drawSectionHeader("AI Analysis", BRAND_PRIMARY);
    writeParagraph(result.general_observation, {
      lineHeight: 14,
      bottomGap: 12,
    });
  }

  drawMetrics(result?.key_metrics);

  if (Array.isArray(result?.key_findings) && result.key_findings.length > 0) {
    drawSectionHeader("Key Findings", [217, 119, 6]);
    drawNumberedCards(result.key_findings, [245, 158, 11]);
    y += 4;
  }

  if (
    Array.isArray(result?.recommendations) &&
    result.recommendations.length > 0
  ) {
    drawSectionHeader("Recommendations", [5, 150, 105]);
    drawNumberedCards(result.recommendations, [34, 197, 94]);
    y += 4;
  }

  if (result?.conclusion) {
    drawSectionHeader("Conclusion", [55, 65, 81]);
    writeParagraph(result.conclusion, { lineHeight: 14, bottomGap: 12 });
  }

  if (result?.metadata) {
    drawSectionHeader("Metadata", [99, 102, 241]);

    const metadataLines = [
      result.metadata.dataset_name
        ? `Dataset: ${toPlainText(result.metadata.dataset_name)}`
        : null,
      result.metadata.period_analyzed
        ? `Period: ${toPlainText(result.metadata.period_analyzed)}`
        : null,
      result.metadata.records_analyzed !== undefined
        ? `Records analyzed: ${toPlainText(result.metadata.records_analyzed)}`
        : null,
    ].filter(Boolean);

    metadataLines.forEach((line) => {
      writeParagraph(line, { fontSize: 9.5, color: TEXT_MUTED, bottomGap: 5 });
    });
  }

  const totalPages = doc.internal.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);

    doc.setDrawColor(...BORDER_LIGHT);
    doc.line(margin, pageHeight - 40, pageWidth - margin, pageHeight - 40);

    if (logo?.dataUrl) {
      const logoHeight = 12;
      const logoWidth = (logo.width / logo.height) * logoHeight;
      doc.addImage(
        logo.dataUrl,
        "PNG",
        margin,
        pageHeight - 32,
        logoWidth,
        logoHeight,
      );

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...TEXT_MUTED);
      doc.text(
        "generated by SensieBI",
        margin + logoWidth + 8,
        pageHeight - 22,
      );
    } else {
      drawFallbackLogoMark(doc, margin, pageHeight - 25);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...TEXT_MUTED);
      doc.text("generated by SensieBI", margin + 18, pageHeight - 22);
    }

    doc.text(
      `Page ${page} of ${totalPages}`,
      pageWidth - margin,
      pageHeight - 22,
      {
        align: "right",
      },
    );
  }

  doc.save(`trend-analysis-${today()}.pdf`);
}
