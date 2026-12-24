export interface PreviewBrand {
  id: string;
  name: string;
  industry: string;
  connectedCount: number;
  initials: string;
  color: string;
}

export interface PreviewPost {
  id: string;
  brandId: string;
  title: string;
  caption: string;
  platform: "Instagram" | "Facebook" | "LinkedIn" | "X" | "YouTube";
  dayLabel: string;
  timeLabel: string;
  slotRow: 0 | 1 | 2 | 3;
  colIndex: number; // 0=Mon .. 6=Sun
  status: "scheduled" | "pending_approval" | "draft" | "manual_publish_required";
  toneClass: string;
}

export interface PreviewApproval {
  id: string;
  title: string;
  platform: string;
  author: string;
  scheduledFor: string;
  status: "pending" | "approved" | "changes_requested";
}

export interface PreviewMessage {
  id: string;
  sender: string;
  channel: "Instagram DM" | "Instagram Comment" | "Facebook Message";
  snippet: string;
  timeAgo: string;
  unread: boolean;
}

export interface PreviewLead {
  id: string;
  name: string;
  source: string;
  enquiry: string;
  stage: "New" | "Qualified" | "Contacted" | "Follow-up" | "Converted";
  assignedTo: string;
}

export const PREVIEW_BRANDS: PreviewBrand[] = [
  {
    id: "brand-aurora",
    name: "Aurora Dental Studio",
    industry: "Healthcare",
    connectedCount: 0,
    initials: "AD",
    color: "#5b46e8",
  },
  {
    id: "brand-saffron",
    name: "Saffron Table Kitchen",
    industry: "Restaurant",
    connectedCount: 0,
    initials: "ST",
    color: "#d9268a",
  },
  {
    id: "brand-pulse",
    name: "Pulse Athletics Gym",
    industry: "Fitness",
    connectedCount: 0,
    initials: "PA",
    color: "#2563eb",
  },
];

export const WEEK_DAYS = ["Mon 21", "Tue 22", "Wed 23", "Thu 24", "Fri 25", "Sat 26", "Sun 27"];
export const TIME_SLOTS = ["9 AM", "12 PM", "3 PM", "6 PM"];

export const PREVIEW_POSTS: PreviewPost[] = [
  {
    id: "post-1",
    brandId: "brand-aurora",
    title: "Aligner FAQ Reel",
    caption: "Three common questions our patients ask before starting clear aligners. Book a consultation at our Jubilee Hills clinic.",
    platform: "Instagram",
    dayLabel: "Mon 21",
    timeLabel: "9:30 AM",
    slotRow: 0,
    colIndex: 0,
    status: "scheduled",
    toneClass: "bg-pink-50/90 border-pink-200/70",
  },
  {
    id: "post-2",
    brandId: "brand-aurora",
    title: "Clinic Team Spotlight",
    caption: "Meet Dr. Kavya Nair, leading our preventive and restorative care desk since 2019.",
    platform: "LinkedIn",
    dayLabel: "Tue 22",
    timeLabel: "10:15 AM",
    slotRow: 0,
    colIndex: 1,
    status: "pending_approval",
    toneClass: "bg-sky-50/90 border-sky-200/70",
  },
  {
    id: "post-3",
    brandId: "brand-aurora",
    title: "Weekend Checkup Reminder",
    caption: "Routine scaling and digital scan slots open this Saturday morning. Reply with CHECKUP for available times.",
    platform: "Instagram",
    dayLabel: "Wed 23",
    timeLabel: "12:30 PM",
    slotRow: 1,
    colIndex: 2,
    status: "pending_approval",
    toneClass: "bg-violet-50/90 border-violet-200/70",
  },
  {
    id: "post-4",
    brandId: "brand-aurora",
    title: "Patient Story Carousel",
    caption: "How gentle pediatric visits help kids build lifelong dental habits.",
    platform: "Facebook",
    dayLabel: "Thu 24",
    timeLabel: "3:00 PM",
    slotRow: 2,
    colIndex: 3,
    status: "scheduled",
    toneClass: "bg-blue-50/90 border-blue-200/70",
  },
  {
    id: "post-5",
    brandId: "brand-aurora",
    title: "Story: Clinic Hours Update",
    caption: "Holiday hours notice for December 25 and 26. Manual publishing reminder queued.",
    platform: "Instagram",
    dayLabel: "Fri 25",
    timeLabel: "11:45 AM",
    slotRow: 0,
    colIndex: 4,
    status: "manual_publish_required",
    toneClass: "bg-amber-50/90 border-amber-200/70",
  },
  {
    id: "post-6",
    brandId: "brand-aurora",
    title: "Before/After Care Guide",
    caption: "Simple after-care steps for the first 48 hours after whitening.",
    platform: "Instagram",
    dayLabel: "Sat 26",
    timeLabel: "6:15 PM",
    slotRow: 3,
    colIndex: 5,
    status: "draft",
    toneClass: "bg-slate-50/90 border-slate-200/80",
  },
];

export const PREVIEW_APPROVALS: PreviewApproval[] = [
  {
    id: "apr-1",
    title: "Clinic Team Spotlight",
    platform: "LinkedIn post",
    author: "Riya Menon",
    scheduledFor: "Tue 22, 10:15 AM IST",
    status: "pending",
  },
  {
    id: "apr-2",
    title: "Weekend Checkup Reminder",
    platform: "Instagram carousel",
    author: "Karthik Rao",
    scheduledFor: "Wed 23, 12:30 PM IST",
    status: "pending",
  },
  {
    id: "apr-3",
    title: "Patient Story Carousel",
    platform: "Facebook post",
    author: "Riya Menon",
    scheduledFor: "Thu 24, 3:00 PM IST",
    status: "approved",
  },
];

export const PREVIEW_MESSAGES: PreviewMessage[] = [
  {
    id: "msg-1",
    sender: "Ananya Reddy",
    channel: "Instagram Comment",
    snippet: "CHECKUP — do you have slots on Saturday morning?",
    timeAgo: "4m",
    unread: true,
  },
  {
    id: "msg-2",
    sender: "Vikram Kulkarni",
    channel: "Instagram DM",
    snippet: "Can you share consultation timings for Jubilee Hills?",
    timeAgo: "18m",
    unread: true,
  },
  {
    id: "msg-3",
    sender: "Meera Nair",
    channel: "Facebook Message",
    snippet: "Thanks for the follow-up reminder.",
    timeAgo: "1h",
    unread: false,
  },
  {
    id: "msg-4",
    sender: "Suresh Babu",
    channel: "Instagram Comment",
    snippet: "Very clear explanation about aligner care.",
    timeAgo: "3h",
    unread: false,
  },
];

export const PREVIEW_LEADS: PreviewLead[] = [
  {
    id: "lead-1",
    name: "Ananya Reddy",
    source: "Instagram comment · CHECKUP",
    enquiry: "Saturday morning dental checkup enquiry",
    stage: "New",
    assignedTo: "Unassigned",
  },
  {
    id: "lead-2",
    name: "Vikram Kulkarni",
    source: "Instagram DM",
    enquiry: "Requested consultation timings for aligners",
    stage: "Qualified",
    assignedTo: "Riya Menon",
  },
  {
    id: "lead-3",
    name: "Prakash Rao",
    source: "Facebook message",
    enquiry: "Pediatric checkup for 7-year-old",
    stage: "Follow-up",
    assignedTo: "Karthik Rao",
  },
];
