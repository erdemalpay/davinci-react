import { TFunction } from "i18next";
import { ShipmentPlan } from "./preOrderShipmentPreview";

type PdfMake = {
  fonts: Record<string, Record<string, string>>;
  createPdf: (documentDefinition: object) => {
    download: (fileName: string) => void;
  };
};

const ROBOTO_URL =
  "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.66/fonts/Roboto";

/**
 * Erdem'in 26 Kasım çıktısının düzeninde listeyi indirir: yeni siparişler,
 * kendi numarasından gidecekler ve gel-al. pdfmake GenericTable'daki gibi
 * yalnızca indirirken yüklenir.
 */
export async function downloadShipmentList(
  plan: ShipmentPlan,
  productNames: string[],
  date: string,
  t: TFunction
) {
  await import("pdfmake/build/pdfmake");
  const { pdfMake } = window as unknown as { pdfMake: PdfMake };
  pdfMake.fonts = {
    Roboto: {
      normal: `${ROBOTO_URL}/Roboto-Regular.ttf`,
      bold: `${ROBOTO_URL}/Roboto-Medium.ttf`,
      italics: `${ROBOTO_URL}/Roboto-Italic.ttf`,
      bolditalics: `${ROBOTO_URL}/Roboto-MediumItalic.ttf`,
    },
  };

  const title = `${t("Pre-Order Shipment")} – ${date}`;
  pdfMake
    .createPdf({
      content: [
        { text: title, style: "title" },
        { text: productNames.join(", "), margin: [0, 0, 0, 10] },
        {
          text: `${t("New orders")} (${plan.createdCopies.length})`,
          style: "section",
        },
        {
          table: {
            headerRows: 1,
            widths: ["auto", "auto", "auto", "*", "*"],
            body: [
              [
                "#",
                t("New order"),
                t("Original"),
                t("Customer"),
                t("Box contents"),
              ].map((text) => ({ text, bold: true })),
              ...plan.createdCopies.map((copy, index) => [
                String(index + 1),
                copy.copyNumber,
                `#${copy.shopifyOrderNumber}`,
                copy.customerName,
                copy.sendNames.join("\n"),
              ]),
            ],
          },
        },
        {
          text: `${t("Open orders shipping under their own number")} (${
            plan.ownNumber.length
          })`,
          style: "section",
        },
        {
          ul: plan.ownNumber.map(
            (preview) =>
              `#${preview.shopifyOrderNumber}: ${preview.sendNames.join(", ")}`
          ),
        },
        {
          text: `${t("Pick-up – customer will be notified")} (${
            plan.pickupOrderNumbers.length
          })`,
          style: "section",
        },
        plan.pickupOrderNumbers.map((number) => `#${number}`).join(", "),
      ],
      styles: {
        title: { fontSize: 16, bold: true },
        section: { fontSize: 13, bold: true, margin: [0, 14, 0, 6] },
      },
      defaultStyle: { fontSize: 10 },
    })
    .download(`${title}.pdf`);
}
