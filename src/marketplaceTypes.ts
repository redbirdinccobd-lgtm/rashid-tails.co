export type TechnicianVerificationStatus =
  | "Pending Verification"
  | "Approved"
  | "Rejected"
  | "More Info Needed"
  | "Suspended";

export type TechnicianAvailability = "Available" | "Busy" | "On Leave";

export type TileWorkCategory =
  | "Floor Tile"
  | "Wall Tile"
  | "Bathroom & Kitchen"
  | "Staircase"
  | "Decorative Tile"
  | "Large-Format Tile"
  | "Mosaic & Specialized";

export const TILE_WORK_CATEGORIES: Array<{
  id: TileWorkCategory;
  bn: string;
  en: string;
}> = [
  { id: "Floor Tile", bn: "ফ্লোর টাইলস স্থাপন", en: "Floor Tile" },
  { id: "Wall Tile", bn: "ওয়াল টাইলস স্থাপন", en: "Wall Tile" },
  { id: "Bathroom & Kitchen", bn: "বাথরুম ও কিচেন টাইলস", en: "Bathroom & Kitchen" },
  { id: "Staircase", bn: "সিঁড়ি ও গ্রানাইট/মার্বেল", en: "Staircase" },
  { id: "Decorative Tile", bn: "ডেকোরেটিভ ও ফিচার ওয়াল", en: "Decorative Tile" },
  { id: "Large-Format Tile", bn: "লার্জ-ফরম্যাট (৮০০×৮০০+ / স্ল্যাব)", en: "Large-Format Tile" },
  { id: "Mosaic & Specialized", bn: "মোজাইক ও ইপক্সি গ্রাউট বিশেষজ্ঞ", en: "Mosaic & Specialized" },
];

export const BANGLADESH_LOCATIONS: Record<string, { bn: string; upazilas: string[] }> = {
  Faridpur: {
    bn: "ফরিদপুর",
    upazilas: [
      "Faridpur Sadar (Ambikapur)",
      "Bhanga",
      "Boalmari",
      "Alfadanga",
      "Madhukhali",
      "Nagarkanda",
      "Saltha",
      "Sadarpur",
      "Charbhadrasan",
    ],
  },
  Dhaka: {
    bn: "ঢাকা",
    upazilas: [
      "Dhanmondi",
      "Mirpur",
      "Uttara",
      "Gulshan / Banani",
      "Mohammadpur",
      "Motijheel",
      "Keraniganj",
      "Savar",
      "Dhamrai",
    ],
  },
  Rajbari: {
    bn: "রাজবাড়ী",
    upazilas: ["Rajbari Sadar", "Goalanda", "Pangsha", "Baliakandi", "Kalukhali"],
  },
  Madaripur: {
    bn: "মাদারীপুর",
    upazilas: ["Madaripur Sadar", "Shibchar", "Rajoir", "Kalkini", "Dasar"],
  },
  Gopalganj: {
    bn: "গোপালগঞ্জ",
    upazilas: ["Gopalganj Sadar", "Muksudpur", "Kashiani", "Kotalipara", "Tungipara"],
  },
  Shariatpur: {
    bn: "শরীয়তপুর",
    upazilas: ["Shariatpur Sadar", "Zajira", "Naria", "Bhedarganj", "Damudya", "Gosairhat"],
  },
  Gazipur: {
    bn: "গাজীপুর",
    upazilas: ["Gazipur Sadar", "Tongi", "Kaliakair", "Kapasia", "Sreepur"],
  },
  Narayanganj: {
    bn: "নারায়ণগঞ্জ",
    upazilas: ["Narayanganj Sadar", "Fatullah", "Siddhirganj", "Rupganj", "Sonargaon"],
  },
  Chattogram: {
    bn: "চট্টগ্রাম",
    upazilas: ["Kotwali / Agrabad", "Nasirabad", "Panchlaish", "Halishahar", "Sitakunda", "Patiya"],
  },
  Khulna: {
    bn: "খুলনা",
    upazilas: ["Khulna Sadar", "Sonadanga", "Khalishpur", "Daulatpur", "Dumuria"],
  },
  Rajshahi: {
    bn: "রাজশাহী",
    upazilas: ["Boalia", "Motihar", "Shah Makhdum", "Paba", "Godagari"],
  },
  Sylhet: {
    bn: "সিলেট",
    upazilas: ["Sylhet Sadar", "South Surma", "Beanibazar", "Golapganj", "Zakiganj"],
  },
  Cumilla: {
    bn: "কুমিল্লা",
    upazilas: ["Cumilla Sadar", "Kotbari", "Daudkandi", "Chandina", "Laksam"],
  },
  Mymensingh: {
    bn: "ময়মনসিংহ",
    upazilas: ["Mymensingh Sadar", "Trishal", "Bhaluka", "Muktagachha"],
  },
  Barishal: {
    bn: "বরিশাল",
    upazilas: ["Barishal Sadar", "Babuganj", "Bakerganj", "Gournadi"],
  },
  Rangpur: {
    bn: "রংপুর",
    upazilas: ["Rangpur Sadar", "Badarganj", "Mithapukur", "Pirganj"],
  },
};

export interface TechnicianProfile {
  id: string;
  userId?: string;
  fullName: string;
  fullNameBn?: string;
  phone: string;
  email?: string;
  photoUrl: string;
  district: string;
  upazila: string;
  coverageAreas: string[];
  experienceYears: number;
  categories: TileWorkCategory[];
  ratePerSqFt: number;
  dailyRate: number;
  portfolioPhotos: string[];
  bio: string;
  bioBn?: string;
  availability: TechnicianAvailability;
  preferredWorkTypes: Array<"Residential" | "Commercial" | "Subcontract" | "Renovation">;
  verificationStatus: TechnicianVerificationStatus;
  verificationNotes?: string;
  membershipId: string;
  membershipIssuedAt?: string;
  membershipExpiryAt?: string;
  cardStatus: "Active" | "Pending" | "Suspended" | "Revoked";
  registeredDate: string;
  nidLast4?: string;
  nidMasked?: string;
  hasIdentityDoc?: boolean;
  referenceName?: string;
  referencePhone?: string;
  addressPrivate?: string;
  ratingAverage: number;
  reviewCount: number;
  completedJobsCount: number;
}

export type MarketplaceBookingStatus =
  | "New Request"
  | "Pending Review"
  | "Technician Assigned"
  | "Quotation Submitted"
  | "Awaiting Customer Approval"
  | "Confirmed"
  | "In Progress"
  | "Completed"
  | "Cancelled"
  | "Disputed";

export interface MarketplaceBooking {
  id: string;
  createdAt: string;
  updatedAt: string;
  customerUserId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  district: string;
  upazila: string;
  serviceAddress: string;
  propertyType: "Residential" | "Commercial" | "Duplex / Villa" | "Industrial";
  category: TileWorkCategory;
  estimatedAreaSqFt: number;
  tileType: string;
  description: string;
  preferredDate: string;
  budgetTk?: number;
  sitePhotos: string[];
  preferredTechnicianId?: string;
  assignedTechnicianId?: string;
  assignedTechnicianName?: string;
  bookingSource: "Direct" | "Marketplace" | "Referral";
  referralCodeUsed?: string;
  referredByUserId?: string;
  status: MarketplaceBookingStatus;
  quotationLaborTk?: number;
  quotationMaterialsTk?: number;
  quotationTotalTk?: number;
  quotationNotes?: string;
  quotationSubmittedAt?: string;
  customerApprovedAt?: string;
  completedAt?: string;
  customerConfirmedCompletion?: boolean;
  reviewSubmitted?: boolean;
  disputeId?: string;
  invoiceNumber?: string;
}

export interface CommissionSettings {
  defaultPercent: number;
  marketplacePercent: number;
  directProjectPercent: number;
  fixedFeeAmount: number;
  applyOnMaterials: boolean;
  promoActive: boolean;
  promoPercent: number;
  promoLabel?: string;
  categoryRates: Record<string, number>;
}

export interface CommissionRecord {
  id: string;
  bookingId: string;
  technicianId: string;
  technicianName: string;
  category: string;
  bookingSource: string;
  laborAmountTk: number;
  materialsAmountTk: number;
  commissionableBaseTk: number;
  commissionRatePercent: number;
  fixedFeeTk: number;
  companyCommissionTk: number;
  technicianNetPayoutTk: number;
  status: "Pending Review" | "Confirmed" | "Settled" | "Voided";
  createdAt: string;
  settledAt?: string;
  settledBy?: string;
  notes?: string;
}

export type ReferralStatus =
  | "Clicked"
  | "Registered"
  | "Booking Submitted"
  | "Booking Confirmed"
  | "Job Completed"
  | "Reward Pending"
  | "Reward Approved"
  | "Reward Paid"
  | "Cancelled"
  | "Rejected";

export interface ReferralSettings {
  rewardType: "Cash" | "Wallet Credit" | "Discount" | "Loyalty Points";
  rewardMode: "Fixed" | "Percentage";
  fixedAmountTk: number;
  percentOfLabor: number;
  minQualifyingJobValueTk: number;
  maxRewardTk: number;
  attributionDays: number;
  campaignActive: boolean;
  campaignTitleBn: string;
  campaignTitleEn: string;
  deductFromTechnicianEarnings: boolean;
}

export interface ReferralRecord {
  id: string;
  referralCode: string;
  referrerUserId: string;
  referrerName: string;
  referrerPhone?: string;
  referredCustomerName?: string;
  referredCustomerPhone?: string;
  referredUserId?: string;
  bookingId?: string;
  qualifyingJobValueTk: number;
  rewardAmountTk: number;
  rewardType: string;
  status: ReferralStatus;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  approvedBy?: string;
  paidAt?: string;
  rejectionReason?: string;
}

export interface MarketplaceReview {
  id: string;
  bookingId: string;
  technicianId: string;
  technicianName: string;
  customerUserId?: string;
  customerName: string;
  rating: number;
  comment: string;
  category: string;
  verifiedBooking: boolean;
  createdAt: string;
}

export interface MarketplaceDispute {
  id: string;
  bookingId: string;
  raisedByUserId: string;
  raisedByName: string;
  raisedByRole: string;
  reason: string;
  status: "Open" | "Under Review" | "Resolved" | "Closed";
  resolutionNotes?: string;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}
