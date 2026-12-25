export interface TestimonialItem {
  clientName: string;
  roleCompany: string;
  reviewText: string;
}

export interface SiteSettingsPayload {
  testimonialsTitle: string;
  testimonialsSubtitle: string;
  testimonials: TestimonialItem[];
}

export const DEFAULT_SITE_SETTINGS: SiteSettingsPayload = {
  testimonialsTitle: "What Our Clients Say",
  testimonialsSubtitle:
    "Read reviews from business owners who scaled their WhatsApp & Instagram replies using Social by Aispace.",
  testimonials: [
    {
      clientName: "Dr. Kavya Rao",
      roleCompany: "Aurora Dental Clinic, Hyderabad",
      reviewText:
        "Our WhatsApp Business number stays on our reception phone while Gemini replies in Telugu and Tenglish within seconds.",
    },
    {
      clientName: "Rohan Mehta",
      roleCompany: "UrbanGlow Skincare",
      reviewText:
        "Instagram Reel Comment-to-DM doubled our daily product enquiries without hiring extra support staff.",
    },
    {
      clientName: "Suresh Nair",
      roleCompany: "FreshBite Sweets & Catering",
      reviewText:
        "Catalog prices, bookings, and PhonePe order tracking are all in one place — clients get instant answers 24/7.",
    },
  ],
};
