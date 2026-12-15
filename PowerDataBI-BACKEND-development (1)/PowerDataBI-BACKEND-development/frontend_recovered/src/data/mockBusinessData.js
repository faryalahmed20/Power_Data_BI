export const mockBusinesses = [
  {
    id: "business-1",
    name: "Avanceon",
    industry: "Technology",
    logo: null, // Will be set when business uploads a logo
    ownerId: "user-1", // References mockUser.id
    createdAt: "2024-01-15",
  },
  {
    id: "business-2",
    name: "Acme Healthcare",
    industry: "Healthcare",
    logo: null,
    ownerId: "user-1", // Same owner for demo purposes
    createdAt: "2024-03-20",
  },
  {
    id: "business-3",
    name: "TechVision Analytics",
    industry: "Finance",
    logo: null,
    ownerId: "user-1",
    createdAt: "2024-06-10",
  },
];

// User role mappings per business
// Maps userId -> businessId -> role
export const userBusinessRoles = {
  "user-1": {
    "business-1": "Owner",
    "business-2": "Partner",
    "business-3": "Analyst",
  },
};

// Helper function to get user's role for a specific business
export const getUserRoleForBusiness = (userId, businessId) => {
  return userBusinessRoles[userId]?.[businessId] || "Member";
};

export const industries = [
  "Technology",
  "Healthcare",
  "Finance",
  "Retail",
  "Manufacturing",
  "Education",
  "Real Estate",
  "Hospitality",
  "Transportation",
  "Entertainment",
  "Consulting",
  "Other",
];
