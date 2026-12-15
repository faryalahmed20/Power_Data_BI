
import { useContext, useEffect, useMemo, useState } from "react";
import { BusinessContext } from "./MainHome";
import {
  getAllDatasets,
  getDatasetColumns,
  getDatasetRecords,
} from "../services/datasetService";
import jsPDF from "jspdf";
import {
  Document,
  Packer,
  Paragraph,
  HeadingLevel,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  ShadingType,
  AlignmentType,
  Header,
  Footer,
  PageNumber,
} from "docx";
import * as XLSX from "xlsx-js-style";

const PAGE_SIZE = 100;

const FIELD_CANDIDATES = {
  date: [
    "order_date",
    "date",
    "created_at",
    "transaction_date",
    "purchase_date",
    "invoice_date",
  ],
  revenue: [
    "total_amount",
    "total_amount_pkr",
    "grand_total",
    "order_total",
    "total_sales",
    "total_revenue",
    "revenue",
    "sales_amount",
    "amount",
    "subtotal",
  ],
  orderId: [
    "order_id",
    "order_number",
    "transaction_id",
    "invoice_id",
    "id",
  ],
  product: [
    "product_name",
    "product",
    "item_name",
    "item",
    "product_title",
  ],
  quantity: ["quantity", "qty", "units"],
  status: [
    "order_status",
    "status",
    "payment_status",
    "transaction_status",
  ],
};

const normalize = (value) =>
  String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const toNumber = (value) => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  if (value === null || value === undefined || value === "") {
    return 0;
  }

  const parsed = Number(String(value).replace(/[^0-9.-]/g, ""));

  return Number.isFinite(parsed) ? parsed : 0;
};

const formatMoney = (value) =>
  Number(value || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 2,
  });

const getValue = (row, field) => {
  if (!row || !field) return undefined;

  const key = Object.keys(row).find(
    (item) => normalize(item) === normalize(field)
  );

  return key ? row[key] : undefined;
};

// Extract a readable column name from different API formats
const getColumnName = (column) => {
  if (typeof column === "string") return column;

  if (!column || typeof column !== "object") return "";

  return (
    column.column_name ||
    column.name ||
    column.field ||
    column.key ||
    column.column ||
    ""
  );
};

// Handle different possible API response structures
const extractColumnsFromResponse = (response) => {
  if (Array.isArray(response)) {
    return response.map(getColumnName).filter(Boolean);
  }

  if (!response || typeof response !== "object") {
    return [];
  }

  const possibleArrays = [
    response.data,
    response.columns,
    response.data?.columns,
    response.data?.data,
    response.results,
  ];

  for (const item of possibleArrays) {
    if (Array.isArray(item)) {
      return item.map(getColumnName).filter(Boolean);
    }
  }

  return [];
};

const detectField = (columns, candidates) => {
  for (const candidate of candidates) {
    const match = columns.find(
      (column) => normalize(getColumnName(column)) === normalize(candidate)
    );

    if (match) return getColumnName(match);
  }

  return "";
};

const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
};

const getDateKey = (value) => {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0"
  )}`;
};

const isInvalidOrder = (row, statusField) => {
  if (!statusField) return false;

  const status = String(
    getValue(row, statusField) || ""
  ).toLowerCase();

  return [
    "cancelled",
    "canceled",
    "failed",
    "pending",
    "refunded",
    "rejected",
  ].some((value) => status.includes(value));
};

const emptyMapping = {
  date: "",
  revenue: "",
  orderId: "",
  product: "",
  quantity: "",
  status: "",
};

const sectionOptions = [
  ["overview", "Business Overview"],
  ["sales", "Revenue and Sales Summary"],
  ["monthly", "Monthly Performance"],
  ["products", "Top Performing Products"],
  ["trends", "Trends"],
  ["insights", "Key Insights"],
];

export default function AutomatedReportPage() {
  const { currentBusiness } = useContext(BusinessContext);

  const [datasets, setDatasets] = useState([]);
  const [datasetId, setDatasetId] = useState("");

  const [columns, setColumns] = useState([]);
  const [records, setRecords] = useState([]);

  const [loadingDatasets, setLoadingDatasets] = useState(false);
  const [loadingRecords, setLoadingRecords] = useState(false);

  const [error, setError] = useState("");

  const [title, setTitle] = useState("Business Performance Report");
  const [reportType, setReportType] = useState("complete");

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [mapping, setMapping] = useState(emptyMapping);
  const [generated, setGenerated] = useState(false);

  const [selectedKPIs, setSelectedKPIs] = useState([
    "revenue",
    "orders",
    "aov",
  ]);

  const [selectedSections, setSelectedSections] = useState([
    "overview",
    "sales",
    "monthly",
    "products",
    "trends",
    "insights",
  ]);

  const selectedDataset = datasets.find(
    (item) => String(item.id) === String(datasetId)
  );

  // Load datasets
  useEffect(() => {
    let cancelled = false;

    const loadDatasets = async () => {
      if (!currentBusiness?.id) {
        setDatasets([]);
        return;
      }

      setLoadingDatasets(true);
      setError("");

      try {
        const response = await getAllDatasets(currentBusiness.id);

        if (cancelled) return;

        if (response?.success) {
          setDatasets(
            (response.data || []).filter(
              (item) => item.ingestion_status === "completed"
            )
          );
        } else {
          setError(
            response?.message || "Unable to load datasets."
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load datasets.");
        }
      } finally {
        if (!cancelled) {
          setLoadingDatasets(false);
        }
      }
    };

    loadDatasets();

    return () => {
      cancelled = true;
    };
  }, [currentBusiness?.id]);

  // Load selected dataset columns and all records
  const handleDatasetChange = async (id) => {
    setDatasetId(id);
    setRecords([]);
    setColumns([]);
    setMapping(emptyMapping);
    setGenerated(false);
    setError("");

    if (!id || !currentBusiness?.id) return;

    setLoadingRecords(true);

    try {
      const businessId = currentBusiness.id;
      const numericDatasetId = Number(id);

      // Fetch columns
      const columnResponse = await getDatasetColumns(
        businessId,
        numericDatasetId
      );

      // Fetch all records using pagination
      let allRecords = [];
      let page = 1;

      while (true) {
        const response = await getDatasetRecords(
          businessId,
          numericDatasetId,
          page,
          PAGE_SIZE
        );

        if (!response?.success || !response?.data) {
          throw new Error(
            response?.message ||
              "Unable to load dataset records."
          );
        }

        const batch = response.data.records || [];

        allRecords = [...allRecords, ...batch];

        if (batch.length < PAGE_SIZE) break;

        page += 1;
      }

      // Convert records into usable row objects
      const normalizedRows = allRecords
        .map((record) => record?.data || record)
        .filter(
          (record) =>
            record &&
            typeof record === "object" &&
            !Array.isArray(record)
        );

      if (!normalizedRows.length) {
        throw new Error(
          "The selected dataset contains no records."
        );
      }

      // Extract columns from API response
      let apiColumns = extractColumnsFromResponse(columnResponse);

      // Also extract columns from actual dataset records.
      // This ensures columns missing from the API response
      // are still available in the dropdown.
      const recordColumns = [
        ...new Set(
          normalizedRows.flatMap((row) => Object.keys(row))
        ),
      ];

      // Combine API columns and record columns without duplicates
      const allColumnNames = [
        ...new Set([...apiColumns, ...recordColumns]),
      ];

      const fetchedColumns = allColumnNames.map(
        (column_name) => ({ column_name })
      );

      setColumns(fetchedColumns);
      setRecords(normalizedRows);

      // Automatically detect common business fields
      setMapping({
        date: detectField(
          fetchedColumns,
          FIELD_CANDIDATES.date
        ),
        revenue: detectField(
          fetchedColumns,
          FIELD_CANDIDATES.revenue
        ),
        orderId: detectField(
          fetchedColumns,
          FIELD_CANDIDATES.orderId
        ),
        product: detectField(
          fetchedColumns,
          FIELD_CANDIDATES.product
        ),
        quantity: detectField(
          fetchedColumns,
          FIELD_CANDIDATES.quantity
        ),
        status: detectField(
          fetchedColumns,
          FIELD_CANDIDATES.status
        ),
      });

      if (!allColumnNames.length) {
        setError(
          "Records loaded, but no columns could be identified."
        );
      }
    } catch (err) {
      setError(err.message || "Failed to load dataset.");
    } finally {
      setLoadingRecords(false);
    }
  };

  // Available dropdown column names
  const columnOptions = useMemo(() => {
    return [
      ...new Set(
        columns
          .map(getColumnName)
          .filter(Boolean)
      ),
    ];
  }, [columns]);

  // Calculate report metrics from actual records
  const reportData = useMemo(() => {
    if (!records.length) return null;

    let filteredRows = records;

    if (startDate || endDate) {
      filteredRows = filteredRows.filter((row) => {
        const value = getValue(row, mapping.date);

        if (!value) return false;

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return false;

        if (
          startDate &&
          date < new Date(`${startDate}T00:00:00`)
        ) {
          return false;
        }

        if (
          endDate &&
          date > new Date(`${endDate}T23:59:59`)
        ) {
          return false;
        }

        return true;
      });
    }

    const validRows = filteredRows.filter(
      (row) => !isInvalidOrder(row, mapping.status)
    );

    const getRevenue = (row) => {
      const directValue = getValue(
        row,
        mapping.revenue
      );

      if (
        directValue !== undefined &&
        directValue !== null &&
        directValue !== ""
      ) {
        return toNumber(directValue);
      }

      const quantity =
        toNumber(getValue(row, mapping.quantity)) || 1;

      const price = toNumber(
        getValue(row, "unit_price") ??
          getValue(row, "selling_price") ??
          getValue(row, "price")
      );

      return price * quantity;
    };

    const totalRevenue = validRows.reduce(
      (sum, row) => sum + getRevenue(row),
      0
    );

    const orderIds = validRows
      .map((row) => getValue(row, mapping.orderId))
      .filter(
        (value) =>
          value !== undefined &&
          value !== null &&
          value !== ""
      );

    const totalOrders =
      mapping.orderId && orderIds.length
        ? new Set(orderIds.map(String)).size
        : validRows.length;

    const averageOrderValue = totalOrders
      ? totalRevenue / totalOrders
      : 0;

    // Monthly performance
    const monthlyMap = {};

    validRows.forEach((row) => {
      const dateValue = getValue(row, mapping.date);
      const month = getDateKey(dateValue);

      if (!month) return;

      if (!monthlyMap[month]) {
        monthlyMap[month] = {
          month,
          revenue: 0,
          orders: 0,
        };
      }

      monthlyMap[month].revenue += getRevenue(row);
      monthlyMap[month].orders += 1;
    });

    const monthly = Object.values(monthlyMap).sort(
      (a, b) => a.month.localeCompare(b.month)
    );

    // Top products
    const productMap = {};

    validRows.forEach((row) => {
      const product = mapping.product
        ? String(
            getValue(row, mapping.product) || "Unspecified"
          )
        : "Product field not selected";

      if (!productMap[product]) {
        productMap[product] = {
          product,
          revenue: 0,
          orders: 0,
        };
      }

      productMap[product].revenue += getRevenue(row);
      productMap[product].orders += 1;
    });

    const topProducts = Object.values(productMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    // Revenue trend
    const firstMonth = monthly[0];
    const lastMonth = monthly[monthly.length - 1];

    const revenueGrowth =
      firstMonth &&
      lastMonth &&
      firstMonth.revenue !== 0
        ? ((lastMonth.revenue - firstMonth.revenue) /
            firstMonth.revenue) *
          100
        : null;

    // Key insights
    const insights = [];

    if (totalOrders > 0) {
      insights.push(
        `The dataset contains ${totalOrders.toLocaleString()} valid orders or records.`
      );
    }

    if (totalRevenue > 0) {
      insights.push(
        `Total recorded revenue is ${formatMoney(totalRevenue)}.`
      );
    }

    if (topProducts.length && mapping.product) {
      insights.push(
        `${topProducts[0].product} is the top-performing product by recorded revenue.`
      );
    }

    if (revenueGrowth !== null && monthly.length > 1) {
      insights.push(
        `Revenue changed by ${revenueGrowth.toFixed(1)}% between the first and last available months.`
      );
    }

    if (!mapping.date) {
      insights.push(
        "Select a date column to enable monthly performance and trend analysis."
      );
    }

    return {
      totalRows: records.length,
      filteredRows: validRows.length,
      totalRevenue,
      totalOrders,
      averageOrderValue,
      monthly,
      topProducts,
      revenueGrowth,
      insights,
    };
  }, [records, mapping, startDate, endDate]);

  const toggleItem = (value, list, setter) => {
    setter(
      list.includes(value)
        ? list.filter((item) => item !== value)
        : [...list, value]
    );

    setGenerated(false);
  };

  // Generate report preview
  const generateReport = () => {
    if (!datasetId) {
      setError("Please select a dataset.");
      return;
    }

    if (!reportData || reportData.filteredRows === 0) {
      setError(
        "No records found for the selected configuration."
      );
      return;
    }

    if (!mapping.revenue) {
      setError(
        "Please select a revenue column before generating the report."
      );
      return;
    }

    if (
      startDate &&
      endDate &&
      startDate > endDate
    ) {
      setError("Start date cannot be after end date.");
      return;
    }

    setError("");
    setGenerated(true);
  };

  const reportTitle =
    title.trim() || "Business Performance Report";

  const getFilename = (extension) =>
    `${reportTitle.replace(/[^a-z0-9]/gi, "_")}.${extension}`;

  
  // Professional PDF Export
  const exportPDF = () => {
    if (!reportData) return;

    const pdf = new jsPDF("p", "mm", "a4");

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;

    const navy = [45, 45, 126];
    const lightBlue = [239, 242, 255];
    const gray = [100, 100, 115];
    const lightGray = [245, 246, 250];
    const green = [22, 135, 90];

    let y = 20;

    const checkPage = (required = 20) => {
      if (y + required > pageHeight - 20) {
        pdf.addPage();
        y = 20;
      }
    };

    const addHeading = (text) => {
      checkPage(20);

      pdf.setFillColor(...lightBlue);
      pdf.roundedRect(margin, y, contentWidth, 10, 2, 2, "F");

      pdf.setTextColor(...navy);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text(text, margin + 4, y + 6.8);

      y += 16;
    };

    const addParagraph = (text, size = 9) => {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(size);
      pdf.setTextColor(65, 65, 75);

      const lines = pdf.splitTextToSize(
        String(text),
        contentWidth
      );

      checkPage(lines.length * 5 + 5);

      pdf.text(lines, margin, y);
      y += lines.length * 5 + 4;
    };

    const addTable = (headers, rows, widths) => {
      const rowHeight = 9;
      const headerHeight = 10;

      const drawHeader = () => {
        pdf.setFillColor(...navy);
        pdf.rect(margin, y, contentWidth, headerHeight, "F");

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(8);
        pdf.setTextColor(255, 255, 255);

        let x = margin;

        headers.forEach((header, index) => {
          pdf.text(
            String(header),
            x + 3,
            y + 6.5
          );

          x += widths[index];
        });

        y += headerHeight;
      };

      checkPage(headerHeight + rowHeight);
      drawHeader();

      rows.forEach((row, rowIndex) => {
        checkPage(rowHeight + 2);

        if (y === 20) {
          drawHeader();
        }

        if (rowIndex % 2 === 0) {
          pdf.setFillColor(...lightGray);
          pdf.rect(margin, y, contentWidth, rowHeight, "F");
        }

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(8);
        pdf.setTextColor(55, 55, 65);

        let x = margin;

        row.forEach((cell, index) => {
          const value = pdf.splitTextToSize(
            String(cell ?? ""),
            widths[index] - 5
          );

          pdf.text(value[0] || "", x + 3, y + 6);

          x += widths[index];
        });

        y += rowHeight;
      });

      y += 7;
    };

    // Cover / Report Header
    pdf.setFillColor(...navy);
    pdf.rect(0, 0, pageWidth, 48, "F");

    pdf.setTextColor(255, 255, 255);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(20);

    const titleLines = pdf.splitTextToSize(
      reportTitle,
      contentWidth
    );

    pdf.text(titleLines, margin, 20);

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);

    pdf.text(
      "BUSINESS PERFORMANCE REPORT",
      margin,
      38
    );

    y = 60;

    // Report Information
    addHeading("REPORT INFORMATION");

    const metadata = [
      ["Business", currentBusiness?.name || "Business"],
      [
        "Dataset",
        selectedDataset?.dataset_title ||
          selectedDataset?.file_name ||
          "Dataset",
      ],
      ["Report Type", reportType === "complete" ? "Complete Report" : "Custom Report"],
      ["Generated", new Date().toLocaleString()],
      ["Date Range", `${startDate || "All"} to ${endDate || "All"}`],
    ];

    addTable(
      ["Field", "Details"],
      metadata,
      [45, contentWidth - 45]
    );

    // KPI Cards
    const kpis = [];

    if (selectedKPIs.includes("revenue")) {
      kpis.push({
        label: "TOTAL REVENUE",
        value: formatMoney(reportData.totalRevenue),
      });
    }

    if (selectedKPIs.includes("orders")) {
      kpis.push({
        label: "TOTAL ORDERS",
        value: reportData.totalOrders.toLocaleString(),
      });
    }

    if (selectedKPIs.includes("aov")) {
      kpis.push({
        label: "AVERAGE ORDER VALUE",
        value: formatMoney(reportData.averageOrderValue),
      });
    }

    if (kpis.length) {
      addHeading("KEY PERFORMANCE INDICATORS");

      const gap = 4;
      const cardWidth =
        (contentWidth - gap * (kpis.length - 1)) / kpis.length;

      checkPage(30);

      kpis.forEach((kpi, index) => {
        const x = margin + index * (cardWidth + gap);

        pdf.setFillColor(...lightBlue);
        pdf.roundedRect(x, y, cardWidth, 25, 2, 2, "F");

        pdf.setTextColor(...gray);
        pdf.setFontSize(7);
        pdf.setFont("helvetica", "bold");
        pdf.text(kpi.label, x + 3, y + 7);

        pdf.setTextColor(...navy);
        pdf.setFontSize(12);
        pdf.text(
          pdf.splitTextToSize(kpi.value, cardWidth - 6)[0],
          x + 3,
          y + 17
        );
      });

      y += 34;
    }

    if (selectedSections.includes("overview")) {
      addHeading("BUSINESS OVERVIEW");

      addParagraph(
        `This report analyses ${reportData.filteredRows.toLocaleString()} valid records from a total of ${reportData.totalRows.toLocaleString()} records in the selected dataset.`
      );
    }

    if (selectedSections.includes("sales")) {
      addHeading("REVENUE AND SALES SUMMARY");

      const salesRows = [];

      if (selectedKPIs.includes("revenue")) {
        salesRows.push([
          "Total Revenue",
          formatMoney(reportData.totalRevenue),
        ]);
      }

      if (selectedKPIs.includes("orders")) {
        salesRows.push([
          "Total Orders",
          reportData.totalOrders.toLocaleString(),
        ]);
      }

      if (selectedKPIs.includes("aov")) {
        salesRows.push([
          "Average Order Value",
          formatMoney(reportData.averageOrderValue),
        ]);
      }

      if (salesRows.length) {
        addTable(
          ["Metric", "Value"],
          salesRows,
          [90, contentWidth - 90]
        );
      }
    }

    if (selectedSections.includes("monthly")) {
      addHeading("MONTHLY PERFORMANCE");

      if (reportData.monthly.length) {
        addTable(
          ["Month", "Revenue", "Orders / Records"],
          reportData.monthly.map((item) => [
            item.month,
            formatMoney(item.revenue),
            item.orders.toLocaleString(),
          ]),
          [45, 75, contentWidth - 120]
        );
      } else {
        addParagraph("No monthly data available.");
      }
    }

    if (selectedSections.includes("products")) {
      addHeading("TOP PERFORMING PRODUCTS");

      if (mapping.product && reportData.topProducts.length) {
        addTable(
          ["Product", "Revenue", "Records"],
          reportData.topProducts.map((item) => [
            item.product,
            formatMoney(item.revenue),
            item.orders,
          ]),
          [90, 55, contentWidth - 145]
        );
      } else {
        addParagraph("Product data is not available.");
      }
    }

    if (selectedSections.includes("trends")) {
      addHeading("TRENDS AND PERFORMANCE");

      if (reportData.revenueGrowth !== null) {
        const growth = reportData.revenueGrowth;

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(12);
        pdf.setTextColor(
          ...(growth >= 0 ? green : [190, 65, 65])
        );

        checkPage(12);

        pdf.text(
          `${growth >= 0 ? "+" : ""}${growth.toFixed(1)}%`,
          margin,
          y
        );

        y += 8;

        addParagraph(
          "Revenue change between the first and last available months."
        );
      } else {
        addParagraph(
          "Not enough dated data to calculate revenue trends."
        );
      }
    }

    if (selectedSections.includes("insights")) {
      addHeading("KEY BUSINESS INSIGHTS");

      reportData.insights.forEach((item, index) => {
        addParagraph(`${index + 1}. ${item}`);
      });
    }

    // Footer and page numbers
    const totalPages = pdf.internal.getNumberOfPages();

    for (let page = 1; page <= totalPages; page++) {
      pdf.setPage(page);

      pdf.setDrawColor(220, 220, 230);
      pdf.line(
        margin,
        pageHeight - 14,
        pageWidth - margin,
        pageHeight - 14
      );

      pdf.setFontSize(8);
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(...gray);

      pdf.text(
        "PowerDataBI | Business Intelligence Report",
        margin,
        pageHeight - 8
      );

      pdf.text(
        `Page ${page} of ${totalPages}`,
        pageWidth - margin,
        pageHeight - 8,
        { align: "right" }
      );
    }

    pdf.save(getFilename("pdf"));
  };


  
  // Professional Word Export
  const exportWord = async () => {
    if (!reportData) return;

    const navy = "2D2D7E";
    const lightBlue = "EFF2FF";
    const borderColor = "D9DDEC";

    const borders = {
      top: { style: "single", size: 1, color: borderColor },
      bottom: { style: "single", size: 1, color: borderColor },
      left: { style: "single", size: 1, color: borderColor },
      right: { style: "single", size: 1, color: borderColor },
    };

    const heading = (text) =>
      new Paragraph({
        text,
        heading: HeadingLevel.HEADING_1,
        spacing: {
          before: 320,
          after: 140,
        },
        border: {
          bottom: {
            style: "single",
            size: 8,
            color: navy,
            space: 5,
          },
        },
      });

    const paragraph = (text) =>
      new Paragraph({
        text: String(text),
        spacing: {
          after: 120,
          line: 300,
        },
      });

    const createTable = (headers, rows, widths) => {
      const headerCells = headers.map(
        (value, index) =>
          new TableCell({
            width: {
              size: widths[index],
              type: WidthType.PERCENTAGE,
            },
            shading: {
              fill: navy,
              type: ShadingType.CLEAR,
            },
            borders,
            margins: {
              top: 100,
              bottom: 100,
              left: 120,
              right: 120,
            },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: String(value),
                    bold: true,
                    color: "FFFFFF",
                    size: 19,
                  }),
                ],
              }),
            ],
          })
      );

      const bodyRows = rows.map(
        (row, rowIndex) =>
          new TableRow({
            children: row.map(
              (value, index) =>
                new TableCell({
                  width: {
                    size: widths[index],
                    type: WidthType.PERCENTAGE,
                  },
                  shading: {
                    fill: rowIndex % 2 === 0 ? "F5F6FA" : "FFFFFF",
                    type: ShadingType.CLEAR,
                  },
                  borders,
                  margins: {
                    top: 100,
                    bottom: 100,
                    left: 120,
                    right: 120,
                  },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: String(value ?? ""),
                          size: 19,
                          color: "414151",
                        }),
                      ],
                    }),
                  ],
                })
            ),
          })
      );

      return new Table({
        width: {
          size: 100,
          type: WidthType.PERCENTAGE,
        },
        columnWidths: widths.map((width) => width * 100),
        rows: [
          new TableRow({ children: headerCells }),
          ...bodyRows,
        ],
      });
    };

    const children = [
      new Paragraph({
        text: "POWERDATABI",
        heading: HeadingLevel.HEADING_2,
        spacing: { after: 100 },
        run: {
          color: navy,
          bold: true,
        },
      }),

      new Paragraph({
        text: reportTitle,
        heading: HeadingLevel.TITLE,
        spacing: {
          before: 200,
          after: 250,
        },
      }),

      new Paragraph({
        text: "BUSINESS PERFORMANCE REPORT",
        spacing: { after: 300 },
        run: {
          bold: true,
          color: navy,
        },
      }),

      createTable(
        ["Report Information", "Details"],
        [
          ["Business", currentBusiness?.name || "Business"],
          [
            "Dataset",
            selectedDataset?.dataset_title ||
              selectedDataset?.file_name ||
              "Dataset",
          ],
          [
            "Report Type",
            reportType === "complete" ? "Complete Report" : "Custom Report",
          ],
          ["Generated", new Date().toLocaleString()],
          ["Start Date", startDate || "All"],
          ["End Date", endDate || "All"],
        ],
        [35, 65]
      ),
    ];

    // KPI section
    const kpiRows = [];

    if (selectedKPIs.includes("revenue")) {
      kpiRows.push([
        "Total Revenue",
        formatMoney(reportData.totalRevenue),
      ]);
    }

    if (selectedKPIs.includes("orders")) {
      kpiRows.push([
        "Total Orders",
        reportData.totalOrders.toLocaleString(),
      ]);
    }

    if (selectedKPIs.includes("aov")) {
      kpiRows.push([
        "Average Order Value",
        formatMoney(reportData.averageOrderValue),
      ]);
    }

    if (kpiRows.length) {
      children.push(heading("KEY PERFORMANCE INDICATORS"));

      children.push(
        createTable(
          ["KPI", "Performance"],
          kpiRows,
          [50, 50]
        )
      );
    }

    if (selectedSections.includes("overview")) {
      children.push(heading("BUSINESS OVERVIEW"));

      children.push(
        paragraph(
          `This report analyses ${reportData.filteredRows.toLocaleString()} valid records from the selected dataset. The original dataset contains ${reportData.totalRows.toLocaleString()} records.`
        )
      );
    }

    if (selectedSections.includes("sales")) {
      children.push(heading("REVENUE AND SALES SUMMARY"));

      const salesRows = [];

      if (selectedKPIs.includes("revenue")) {
        salesRows.push([
          "Total Revenue",
          formatMoney(reportData.totalRevenue),
        ]);
      }

      if (selectedKPIs.includes("orders")) {
        salesRows.push([
          "Total Orders",
          reportData.totalOrders.toLocaleString(),
        ]);
      }

      if (selectedKPIs.includes("aov")) {
        salesRows.push([
          "Average Order Value",
          formatMoney(reportData.averageOrderValue),
        ]);
      }

      if (salesRows.length) {
        children.push(
          createTable(
            ["Metric", "Value"],
            salesRows,
            [50, 50]
          )
        );
      }
    }

    if (selectedSections.includes("monthly")) {
      children.push(heading("MONTHLY PERFORMANCE"));

      children.push(
        createTable(
          ["Month", "Revenue", "Orders / Records"],
          reportData.monthly.map((item) => [
            item.month,
            formatMoney(item.revenue),
            item.orders.toLocaleString(),
          ]),
          [30, 40, 30]
        )
      );
    }

    if (selectedSections.includes("products")) {
      children.push(heading("TOP PERFORMING PRODUCTS"));

      if (mapping.product && reportData.topProducts.length) {
        children.push(
          createTable(
            ["Product", "Revenue", "Records"],
            reportData.topProducts.map((item) => [
              item.product,
              formatMoney(item.revenue),
              item.orders,
            ]),
            [45, 30, 25]
          )
        );
      } else {
        children.push(
          paragraph("Product data is not available.")
        );
      }
    }

    if (selectedSections.includes("trends")) {
      children.push(heading("TRENDS AND PERFORMANCE"));

      children.push(
        paragraph(
          reportData.revenueGrowth === null
            ? "Not enough dated data to calculate revenue trends."
            : `Revenue changed by ${reportData.revenueGrowth.toFixed(1)}% between the first and last available months.`
        )
      );
    }

    if (selectedSections.includes("insights")) {
      children.push(heading("KEY BUSINESS INSIGHTS"));

      reportData.insights.forEach((item, index) => {
        children.push(
          paragraph(`${index + 1}. ${item}`)
        );
      });
    }

    const doc = new Document({
      styles: {
        default: {
          document: {
            run: {
              font: "Arial",
              size: 21,
              color: "333344",
            },
            paragraph: {
              spacing: {
                line: 300,
                after: 120,
              },
            },
          },
        },
        paragraphStyles: [
          {
            id: "Heading1",
            name: "Heading 1",
            basedOn: "Normal",
            next: "Normal",
            run: {
              size: 28,
              bold: true,
              color: navy,
              font: "Arial",
            },
            paragraph: {
              spacing: {
                before: 320,
                after: 140,
              },
            },
          },
        ],
      },
      sections: [
        {
          properties: {
            page: {
              margin: {
                top: 900,
                right: 900,
                bottom: 900,
                left: 900,
              },
            },
          },
          headers: {
            default: new Header({
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: "POWERDATABI",
                      bold: true,
                      color: navy,
                      size: 18,
                    }),
                    new TextRun({
                      text: "  |  BUSINESS INTELLIGENCE",
                      color: "777788",
                      size: 16,
                    }),
                  ],
                  border: {
                    bottom: {
                      style: "single",
                      size: 6,
                      color: navy,
                    },
                  },
                }),
              ],
            }),
          },
          footers: {
            default: new Footer({
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: "PowerDataBI | Confidential Business Report | Page ",
                      color: "777788",
                      size: 16,
                    }),
                    new TextRun({
                      children: [PageNumber.CURRENT],
                      color: navy,
                      size: 16,
                    }),
                  ],
                }),
              ],
            }),
          },
          children,
        },
      ],
    });

    const blob = await Packer.toBlob(doc);

    downloadBlob(blob, getFilename("docx"));
  };

  
  // Professional Excel Export
  const exportExcel = () => {
    if (!reportData) return;

    const workbook = XLSX.utils.book_new();

    const navy = "2D2D7E";
    const lightBlue = "EFF2FF";
    const white = "FFFFFF";
    const gray = "414151";
    const borderColor = "D9DDEC";

    const thinBorder = {
      top: { style: "thin", color: { rgb: borderColor } },
      bottom: { style: "thin", color: { rgb: borderColor } },
      left: { style: "thin", color: { rgb: borderColor } },
      right: { style: "thin", color: { rgb: borderColor } },
    };

    const titleStyle = {
      font: {
        bold: true,
        color: { rgb: white },
        sz: 16,
        name: "Arial",
      },
      fill: {
        fgColor: { rgb: navy },
      },
      alignment: {
        vertical: "center",
      },
    };

    const headerStyle = {
      font: {
        bold: true,
        color: { rgb: white },
        sz: 11,
        name: "Arial",
      },
      fill: {
        fgColor: { rgb: navy },
      },
      alignment: {
        horizontal: "center",
        vertical: "center",
        wrapText: true,
      },
      border: thinBorder,
    };

    const labelStyle = {
      font: {
        bold: true,
        color: { rgb: navy },
        sz: 10,
      },
      fill: {
        fgColor: { rgb: lightBlue },
      },
      border: thinBorder,
    };

    const valueStyle = {
      font: {
        color: { rgb: gray },
        sz: 10,
      },
      border: thinBorder,
    };

    const currencyStyle = {
      ...valueStyle,
      numFmt: '#,##0.00',
    };

    const sectionTitleStyle = {
      font: {
        bold: true,
        color: { rgb: navy },
        sz: 12,
      },
      fill: {
        fgColor: { rgb: lightBlue },
      },
      border: thinBorder,
    };

    const styleRange = (
      sheet,
      startRow,
      endRow,
      startCol,
      endCol,
      style
    ) => {
      for (let row = startRow; row <= endRow; row++) {
        for (
          let col = startCol;
          col <= endCol;
          col++
        ) {
          const address = XLSX.utils.encode_cell({
            r: row,
            c: col,
          });

          if (sheet[address]) {
            sheet[address].s = style;
          }
        }
      }
    };

    const setColumnWidths = (sheet, widths) => {
      sheet["!cols"] = widths.map((width) => ({
        wch: width,
      }));
    };

    const addTitle = (sheet, title, lastColumn) => {
      sheet["!merges"] = sheet["!merges"] || [];

      sheet["!merges"].push({
        s: { r: 0, c: 0 },
        e: { r: 0, c: lastColumn },
      });

      sheet["A1"].s = titleStyle;
      sheet["!rows"] = [
        { hpt: 32 },
        { hpt: 23 },
      ];
    };

    // SUMMARY SHEET
    const summaryData = [
      ["POWERDATABI BUSINESS REPORT"],
      [reportTitle],
      [],
      ["REPORT INFORMATION", "DETAILS"],
      ["Business", currentBusiness?.name || "Business"],
      [
        "Dataset",
        selectedDataset?.dataset_title ||
          selectedDataset?.file_name ||
          "Dataset",
      ],
      [
        "Report Type",
        reportType === "complete" ? "Complete Report" : "Custom Report",
      ],
      ["Generated", new Date().toLocaleString()],
      ["Start Date", startDate || "All"],
      ["End Date", endDate || "All"],
      [],
      ["KEY PERFORMANCE INDICATORS", "VALUE"],
    ];

    if (selectedKPIs.includes("revenue")) {
      summaryData.push([
        "Total Revenue",
        reportData.totalRevenue,
      ]);
    }

    if (selectedKPIs.includes("orders")) {
      summaryData.push([
        "Total Orders",
        reportData.totalOrders,
      ]);
    }

    if (selectedKPIs.includes("aov")) {
      summaryData.push([
        "Average Order Value",
        reportData.averageOrderValue,
      ]);
    }

    summaryData.push(
      [],
      ["DATASET ANALYSIS", "VALUE"],
      ["Original Records", reportData.totalRows],
      ["Valid Records Analysed", reportData.filteredRows]
    );

    const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);

    addTitle(summarySheet, reportTitle, 1);

    styleRange(summarySheet, 3, 3, 0, 1, headerStyle);
    styleRange(summarySheet, 11, 11, 0, 1, headerStyle);

    const datasetHeaderRow = summaryData.findIndex(
      (row) => row[0] === "DATASET ANALYSIS"
    );

    if (datasetHeaderRow >= 0) {
      styleRange(
        summarySheet,
        datasetHeaderRow,
        datasetHeaderRow,
        0,
        1,
        headerStyle
      );
    }

    for (let row = 4; row < summaryData.length; row++) {
      if (
        summaryData[row]?.[0] &&
        summaryData[row]?.[0] !== "DATASET ANALYSIS"
      ) {
        const isHeader = [
          "KEY PERFORMANCE INDICATORS",
          "DATASET ANALYSIS",
        ].includes(summaryData[row][0]);

        if (!isHeader) {
          const cellA = XLSX.utils.encode_cell({
            r: row,
            c: 0,
          });

          const cellB = XLSX.utils.encode_cell({
            r: row,
            c: 1,
          });

          if (summarySheet[cellA]) {
            summarySheet[cellA].s = labelStyle;
          }

          if (summarySheet[cellB]) {
            summarySheet[cellB].s = valueStyle;
          }
        }
      }
    }

    // Format KPI currency values
    summaryData.forEach((row, index) => {
      if (
        row[0] === "Total Revenue" ||
        row[0] === "Average Order Value"
      ) {
        const cell = XLSX.utils.encode_cell({
          r: index,
          c: 1,
        });

        if (summarySheet[cell]) {
          summarySheet[cell].s = currencyStyle;
        }
      }
    });

    setColumnWidths(summarySheet, [32, 42]);

    summarySheet["!freeze"] = {
      xSplit: 0,
      ySplit: 3,
    };

    XLSX.utils.book_append_sheet(
      workbook,
      summarySheet,
      "Summary"
    );

    // MONTHLY PERFORMANCE SHEET
    if (selectedSections.includes("monthly")) {
      const monthlyData = [
        ["MONTHLY PERFORMANCE"],
        ["Month", "Revenue", "Orders / Records"],
        ...reportData.monthly.map((item) => [
          item.month,
          item.revenue,
          item.orders,
        ]),
      ];

      const monthlySheet = XLSX.utils.aoa_to_sheet(monthlyData);

      addTitle(monthlySheet, "MONTHLY PERFORMANCE", 2);

      styleRange(
        monthlySheet,
        1,
        1,
        0,
        2,
        headerStyle
      );

      if (monthlyData.length > 2) {
        styleRange(
          monthlySheet,
          2,
          monthlyData.length - 1,
          0,
          2,
          valueStyle
        );

        for (let row = 2; row < monthlyData.length; row++) {
          const cell = monthlySheet[
            XLSX.utils.encode_cell({
              r: row,
              c: 1,
            })
          ];

          if (cell) {
            cell.s = currencyStyle;
          }
        }
      }

      setColumnWidths(monthlySheet, [22, 25, 25]);

      monthlySheet["!autofilter"] = {
        ref: `A2:C${monthlyData.length}`,
      };

      monthlySheet["!freeze"] = {
        xSplit: 0,
        ySplit: 2,
      };

      XLSX.utils.book_append_sheet(
        workbook,
        monthlySheet,
        "Monthly Performance"
      );
    }

    // TOP PRODUCTS SHEET
    if (selectedSections.includes("products")) {
      const productsData = [
        ["TOP PERFORMING PRODUCTS"],
        ["Product", "Revenue", "Records"],
        ...reportData.topProducts.map((item) => [
          item.product,
          item.revenue,
          item.orders,
        ]),
      ];

      const productsSheet = XLSX.utils.aoa_to_sheet(productsData);

      addTitle(productsSheet, "TOP PERFORMING PRODUCTS", 2);

      styleRange(
        productsSheet,
        1,
        1,
        0,
        2,
        headerStyle
      );

      if (productsData.length > 2) {
        styleRange(
          productsSheet,
          2,
          productsData.length - 1,
          0,
          2,
          valueStyle
        );

        for (let row = 2; row < productsData.length; row++) {
          const cell = productsSheet[
            XLSX.utils.encode_cell({
              r: row,
              c: 1,
            })
          ];

          if (cell) {
            cell.s = currencyStyle;
          }
        }
      }

      setColumnWidths(productsSheet, [42, 25, 18]);

      productsSheet["!autofilter"] = {
        ref: `A2:C${productsData.length}`,
      };

      productsSheet["!freeze"] = {
        xSplit: 0,
        ySplit: 2,
      };

      XLSX.utils.book_append_sheet(
        workbook,
        productsSheet,
        "Top Products"
      );
    }

    // TRENDS SHEET
    if (selectedSections.includes("trends")) {
      const trendsData = [
        ["BUSINESS TRENDS"],
        ["Metric", "Result"],
        [
          "Revenue Change",
          reportData.revenueGrowth === null
            ? "Not enough data"
            : `${reportData.revenueGrowth.toFixed(1)}%`,
        ],
        [
          "First Available Month",
          reportData.monthly[0]?.month || "N/A",
        ],
        [
          "Latest Available Month",
          reportData.monthly[reportData.monthly.length - 1]?.month || "N/A",
        ],
      ];

      const trendsSheet = XLSX.utils.aoa_to_sheet(trendsData);

      addTitle(trendsSheet, "BUSINESS TRENDS", 1);

      styleRange(
        trendsSheet,
        1,
        1,
        0,
        1,
        headerStyle
      );

      styleRange(
        trendsSheet,
        2,
        trendsData.length - 1,
        0,
        1,
        valueStyle
      );

      setColumnWidths(trendsSheet, [32, 35]);

      XLSX.utils.book_append_sheet(
        workbook,
        trendsSheet,
        "Trends"
      );
    }

    // INSIGHTS SHEET
    if (selectedSections.includes("insights")) {
      const insightsData = [
        ["KEY BUSINESS INSIGHTS"],
        ["#", "Business Insight"],
        ...reportData.insights.map((item, index) => [
          index + 1,
          item,
        ]),
      ];

      const insightsSheet = XLSX.utils.aoa_to_sheet(insightsData);

      addTitle(insightsSheet, "KEY BUSINESS INSIGHTS", 1);

      styleRange(
        insightsSheet,
        1,
        1,
        0,
        1,
        headerStyle
      );

      if (insightsData.length > 2) {
        styleRange(
          insightsSheet,
          2,
          insightsData.length - 1,
          0,
          1,
          valueStyle
        );
      }

      setColumnWidths(insightsSheet, [8, 95]);

      insightsSheet["!rows"] = insightsData.map(
        (_, index) => ({
          hpt: index < 2 ? 25 : 36,
        })
      );

      insightsSheet["!freeze"] = {
        xSplit: 0,
        ySplit: 2,
      };

      XLSX.utils.book_append_sheet(
        workbook,
        insightsSheet,
        "Insights"
      );
    }

    XLSX.writeFile(workbook, getFilename("xlsx"));
  };


  return (
    <div className="max-w-7xl mx-auto p-6">
      {/* Page Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center">
            <span className="text-xl">📊</span>
          </div>

          <div>
            <h1 className="text-2xl font-bold text-[#2D2D7E]">
              Automated Report Generator
            </h1>

            <p className="text-sm text-gray-500">
              Generate business reports from your actual dataset records.
            </p>
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Configuration Panel */}
        <div className="lg:col-span-1 space-y-5">
          {/* Dataset Selection */}
          <section className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
            <h2 className="font-semibold text-gray-800 mb-4">
              1. Select Dataset
            </h2>

            <label className="block text-sm font-medium text-gray-600 mb-2">
              Available datasets
            </label>

            <select
              value={datasetId}
              onChange={(e) =>
                handleDatasetChange(e.target.value)
              }
              disabled={loadingDatasets || loadingRecords}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="">
                {loadingDatasets
                  ? "Loading datasets..."
                  : "Select a dataset"}
              </option>

              {datasets.map((dataset) => (
                <option key={dataset.id} value={dataset.id}>
                  {dataset.dataset_title ||
                    dataset.file_name ||
                    `Dataset ${dataset.id}`}
                </option>
              ))}
            </select>

            {loadingRecords && (
              <p className="text-sm text-blue-700 mt-3">
                Loading dataset columns and all records...
              </p>
            )}

            {records.length > 0 && (
              <p className="text-xs text-green-700 mt-3">
                {records.length.toLocaleString()} records loaded successfully.
              </p>
            )}

            {datasetId && !loadingRecords && (
              <p className="text-xs text-gray-500 mt-2">
                {columnOptions.length} columns available for matching.
              </p>
            )}
          </section>

          {/* Report Configuration */}
          <section className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
            <h2 className="font-semibold text-gray-800 mb-4">
              2. Report Configuration
            </h2>

            <label className="block text-sm text-gray-600 mb-1">
              Report title
            </label>

            <input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setGenerated(false);
              }}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mb-4"
              placeholder="Enter report title"
            />

            <label className="block text-sm text-gray-600 mb-1">
              Report type
            </label>

            <select
              value={reportType}
              onChange={(e) => {
                const value = e.target.value;

                setReportType(value);

                if (value === "complete") {
                  setSelectedKPIs([
                    "revenue",
                    "orders",
                    "aov",
                  ]);

                  setSelectedSections(
                    sectionOptions.map((item) => item[0])
                  );
                }

                setGenerated(false);
              }}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mb-4"
            >
              <option value="complete">
                Complete Report
              </option>

              <option value="custom">
                Custom Report
              </option>
            </select>

            <label className="block text-sm text-gray-600 mb-1">
              Start date
            </label>

            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setGenerated(false);
              }}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mb-3"
            />

            <label className="block text-sm text-gray-600 mb-1">
              End date
            </label>

            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => {
                setEndDate(e.target.value);
                setGenerated(false);
              }}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
          </section>

          {/* Column Mapping */}
          <section className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
            <h2 className="font-semibold text-gray-800 mb-3">
              3. Match Dataset Columns
            </h2>

            <p className="text-xs text-gray-500 mb-4">
              Automatically detected columns are selected. You can manually choose any available column.
            </p>

            {[
              ["date", "Date column"],
              ["revenue", "Revenue / Amount column"],
              ["orderId", "Order ID column"],
              ["product", "Product name column"],
              ["quantity", "Quantity column"],
              ["status", "Order status column"],
            ].map(([key, label]) => (
              <div key={key} className="mb-3">
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {label}
                </label>

                <select
                  value={mapping[key]}
                  onChange={(e) => {
                    setMapping((previous) => ({
                      ...previous,
                      [key]: e.target.value,
                    }));

                    setGenerated(false);
                  }}
                  disabled={!datasetId || loadingRecords}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="">
                    Not selected
                  </option>

                  {columnOptions.map((column, index) => (
                    <option
                      key={`${column}-${index}`}
                      value={column}
                    >
                      {column}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            {datasetId && !loadingRecords && columnOptions.length === 0 && (
              <p className="text-xs text-red-600 mt-2">
                No columns found. Please check the selected dataset.
              </p>
            )}
          </section>

          {/* KPI Selection */}
          <section className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
            <h2 className="font-semibold text-gray-800 mb-3">
              4. Select KPIs
            </h2>

            {[
              ["revenue", "Total Revenue"],
              ["orders", "Total Orders"],
              ["aov", "Average Order Value"],
            ].map(([value, label]) => (
              <label
                key={value}
                className="flex items-center gap-2 text-sm mb-2"
              >
                <input
                  type="checkbox"
                  checked={selectedKPIs.includes(value)}
                  onChange={() =>
                    toggleItem(
                      value,
                      selectedKPIs,
                      setSelectedKPIs
                    )
                  }
                />

                {label}
              </label>
            ))}
          </section>

          {/* Analysis Sections */}
          <section className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
            <h2 className="font-semibold text-gray-800 mb-3">
              5. Analysis Sections
            </h2>

            {sectionOptions.map(([value, label]) => (
              <label
                key={value}
                className="flex items-center gap-2 text-sm mb-2"
              >
                <input
                  type="checkbox"
                  checked={selectedSections.includes(value)}
                  onChange={() =>
                    toggleItem(
                      value,
                      selectedSections,
                      setSelectedSections
                    )
                  }
                />

                {label}
              </label>
            ))}
          </section>

          {/* Generate Button */}
          <button
            onClick={generateReport}
            disabled={
              !datasetId ||
              loadingRecords ||
              !records.length
            }
            className="w-full bg-[#2D2D7E] hover:bg-[#242465] disabled:opacity-50 text-white rounded-lg py-3 font-medium"
          >
            Generate Report
          </button>
        </div>

        {/* Right Report Preview */}
        <div className="lg:col-span-2">
          <section className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm min-h-[500px]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gray-100 pb-4 mb-5">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">
                  Report Preview
                </h2>

                <p className="text-xs text-gray-500 mt-1">
                  Preview is calculated from the selected dataset.
                </p>
              </div>

              {generated && (
                <span className="text-xs font-medium text-green-700 bg-green-50 rounded-full px-3 py-1">
                  Report generated
                </span>
              )}
            </div>

            {!generated || !reportData ? (
              <div className="flex flex-col items-center justify-center text-center py-24">
                <div className="text-5xl mb-4">
                  📄
                </div>

                <h3 className="font-semibold text-gray-700">
                  Your report preview will appear here
                </h3>

                <p className="text-sm text-gray-500 mt-2 max-w-md">
                  Select a completed dataset, configure your report and click Generate Report.
                </p>
              </div>
            ) : (
              <div>
                <h1 className="text-2xl font-bold text-[#2D2D7E] mb-2">
                  {reportTitle}
                </h1>

                <p className="text-sm text-gray-500 mb-5">
                  {currentBusiness?.name} ·{" "}
                  {selectedDataset?.dataset_title ||
                    selectedDataset?.file_name}
                </p>

                {/* KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                  {selectedKPIs.includes("revenue") && (
                    <div className="bg-blue-50 rounded-xl p-4">
                      <p className="text-xs text-gray-500">
                        Total Revenue
                      </p>

                      <p className="text-xl font-bold text-[#2D2D7E] mt-2">
                        {formatMoney(reportData.totalRevenue)}
                      </p>
                    </div>
                  )}

                  {selectedKPIs.includes("orders") && (
                    <div className="bg-blue-50 rounded-xl p-4">
                      <p className="text-xs text-gray-500">
                        Total Orders
                      </p>

                      <p className="text-xl font-bold text-[#2D2D7E] mt-2">
                        {reportData.totalOrders.toLocaleString()}
                      </p>
                    </div>
                  )}

                  {selectedKPIs.includes("aov") && (
                    <div className="bg-blue-50 rounded-xl p-4">
                      <p className="text-xs text-gray-500">
                        Average Order Value
                      </p>

                      <p className="text-xl font-bold text-[#2D2D7E] mt-2">
                        {formatMoney(reportData.averageOrderValue)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Business Overview */}
                {selectedSections.includes("overview") && (
                  <div className="mb-7">
                    <h3 className="font-semibold text-gray-800 mb-2">
                      Business Overview
                    </h3>

                    <p className="text-sm text-gray-600">
                      This report analyses{" "}
                      {reportData.filteredRows.toLocaleString()} records
                      from the selected dataset. The original dataset
                      contains{" "}
                      {reportData.totalRows.toLocaleString()} records.
                    </p>
                  </div>
                )}

                {/* Sales Summary */}
                {selectedSections.includes("sales") && (
                  <div className="mb-7">
                    <h3 className="font-semibold text-gray-800 mb-3">
                      Revenue and Sales Summary
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {selectedKPIs.includes("revenue") && (
                        <div className="border rounded-lg p-3">
                          <p className="text-xs text-gray-500">
                            Revenue
                          </p>

                          <p className="font-semibold mt-1">
                            {formatMoney(reportData.totalRevenue)}
                          </p>
                        </div>
                      )}

                      {selectedKPIs.includes("orders") && (
                        <div className="border rounded-lg p-3">
                          <p className="text-xs text-gray-500">
                            Orders
                          </p>

                          <p className="font-semibold mt-1">
                            {reportData.totalOrders}
                          </p>
                        </div>
                      )}

                      {selectedKPIs.includes("aov") && (
                        <div className="border rounded-lg p-3">
                          <p className="text-xs text-gray-500">
                            Average Order Value
                          </p>

                          <p className="font-semibold mt-1">
                            {formatMoney(reportData.averageOrderValue)}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Monthly Performance */}
                {selectedSections.includes("monthly") && (
                  <div className="mb-7">
                    <h3 className="font-semibold text-gray-800 mb-3">
                      Monthly Performance
                    </h3>

                    {reportData.monthly.length ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left text-gray-500 border-b">
                              <th className="py-2">Month</th>
                              <th className="py-2">Revenue</th>
                              <th className="py-2">
                                Orders / Records
                              </th>
                            </tr>
                          </thead>

                          <tbody>
                            {reportData.monthly.map((item) => (
                              <tr
                                key={item.month}
                                className="border-b"
                              >
                                <td className="py-2">
                                  {item.month}
                                </td>

                                <td className="py-2">
                                  {formatMoney(item.revenue)}
                                </td>

                                <td className="py-2">
                                  {item.orders}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500">
                        No monthly data available. Select a date column.
                      </p>
                    )}
                  </div>
                )}

                {/* Top Products */}
                {selectedSections.includes("products") && (
                  <div className="mb-7">
                    <h3 className="font-semibold text-gray-800 mb-3">
                      Top Performing Products
                    </h3>

                    {mapping.product ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left text-gray-500 border-b">
                              <th className="py-2">Product</th>
                              <th className="py-2">Revenue</th>
                              <th className="py-2">Records</th>
                            </tr>
                          </thead>

                          <tbody>
                            {reportData.topProducts.map((item) => (
                              <tr
                                key={item.product}
                                className="border-b"
                              >
                                <td className="py-2">
                                  {item.product}
                                </td>

                                <td className="py-2">
                                  {formatMoney(item.revenue)}
                                </td>

                                <td className="py-2">
                                  {item.orders}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500">
                        Select a product column to enable product analysis.
                      </p>
                    )}
                  </div>
                )}

                {/* Trends */}
                {selectedSections.includes("trends") && (
                  <div className="mb-7">
                    <h3 className="font-semibold text-gray-800 mb-2">
                      Trends
                    </h3>

                    <p className="text-sm text-gray-600">
                      {reportData.revenueGrowth === null
                        ? "Not enough dated data to calculate revenue change."
                        : `Revenue changed by ${reportData.revenueGrowth.toFixed(1)}% between the first and last available months.`}
                    </p>
                  </div>
                )}

                {/* Insights */}
                {selectedSections.includes("insights") && (
                  <div className="mb-7">
                    <h3 className="font-semibold text-gray-800 mb-2">
                      Key Insights
                    </h3>

                    <ul className="list-disc pl-5 space-y-2 text-sm text-gray-600">
                      {reportData.insights.map((item, index) => (
                        <li key={index}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Export Buttons */}
                <div className="border-t pt-5 mt-6">
                  <h3 className="font-semibold text-gray-800 mb-3">
                    Export Report
                  </h3>

                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={exportPDF}
                      className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm hover:bg-red-700"
                    >
                      Download PDF
                    </button>

                    <button
                      onClick={exportWord}
                      className="px-4 py-2 rounded-lg bg-blue-700 text-white text-sm hover:bg-blue-800"
                    >
                      Download Word
                    </button>

                    <button
                      onClick={exportExcel}
                      className="px-4 py-2 rounded-lg bg-green-700 text-white text-sm hover:bg-green-800"
                    >
                      Download Excel
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
