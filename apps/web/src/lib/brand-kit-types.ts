export interface ReferenceImage {
  id: string;
  name: string;
  previewUrl: string;
  styleNote: string;
  uploadedAt: string;
}

export interface BrandKit {
  brandId: string;
  logoDataUrl: string;
  logoLabel: string;
  primaryColor: string;
  secondaryColor: string;
  footerText: string;
  phoneOrWhatsapp: string;
  website: string;
  mandatoryDisclaimer: string;
  approvedFacts: string[];
  forbiddenClaims: string[];
  autoStampLogo: boolean;
  autoStampFooter: boolean;
  dailyAutoPilotEnabled: boolean;
  dailySuggestionTimeIst: string;
  referenceImages: ReferenceImage[];
}

export function buildDefaultBrandKit(brandId: string, brandName: string, primaryColor: string): BrandKit {
  return {
    brandId,
    logoDataUrl: "",
    logoLabel: brandName,
    primaryColor,
    secondaryColor: "#e1268c",
    footerText: `${brandName} · Jubilee Hills, Hyderabad`,
    phoneOrWhatsapp: "+91 90000 00000 (replace with real number)",
    website: "https://social.aispace.co.in",
    mandatoryDisclaimer: "Informational post only. Confirm timings and availability before visiting.",
    approvedFacts: [
      "Open Mon–Sat, 9:30 AM – 7:30 PM IST",
      "Appointments available via DM or phone enquiry",
    ],
    forbiddenClaims: ["guaranteed cure", "100% painless", "lowest price"],
    autoStampLogo: true,
    autoStampFooter: true,
    dailyAutoPilotEnabled: true,
    dailySuggestionTimeIst: "08:00",
    referenceImages: [],
  };
}
