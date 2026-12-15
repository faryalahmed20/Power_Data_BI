import { useState, useEffect, useContext } from "react";
import {
  Plus,
  Search,
  MoreHorizontal,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Users,
  Mail,
} from "lucide-react";
import AddMemberModal from "../components/member-management/AddMemberModal";
import MemberDetailModal from "../components/member-management/MemberDetailModal";
import InvitationDetailModal from "../components/member-management/InvitationDetailModal";
import { TableSkeleton } from "../components/utils/Skeleton";
import { BusinessContext } from "./MainHome";
import {
  canAddMembers,
  getRoleColor,
  getInvitationStatus,
} from "../utils/rolePermissions";
import { getAllMembers, getInvitations } from "../services/memberService";

const PAGE_SIZE = 8;

export default function ManageMembers() {
  const { currentUserRole, currentBusiness } = useContext(BusinessContext);
  const [activeTab, setActiveTab] = useState("members");
  const [isLoading, setIsLoading] = useState(true);
  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState(null);
  const [invitationsError, setInvitationsError] = useState(null);

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [selectedInvitation, setSelectedInvitation] = useState(null);

  // Pagination
  const [currentMembersPage, setCurrentMembersPage] = useState(1);
  const [currentInvitationsPage, setCurrentInvitationsPage] = useState(1);

  // Reset pagination when search query changes
  useEffect(() => {
    setCurrentMembersPage(1);
    setCurrentInvitationsPage(1);
  }, [searchQuery]);

  // Reset pagination when data changes
  useEffect(() => {
    setCurrentMembersPage(1);
  }, [members.length]);
  useEffect(() => {
    setCurrentInvitationsPage(1);
  }, [invitations.length]);

  const fetchData = async () => {
    if (!currentBusiness) {
      setMembers([]);
      setInvitations([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    setInvitationsError(null);
    setMembers([]);
    setInvitations([]);

    // Fetch members
    try {
      const membersResponse = await getAllMembers(currentBusiness.id);
      if (membersResponse.success && membersResponse.data) {
        let membersData = Array.isArray(membersResponse.data)
          ? membersResponse.data
          : [];
        membersData = membersData.map((member, index) => {
          const memberId =
            member.id !== undefined
              ? member.id
              : member.member_id !== undefined
                ? member.member_id
                : member.user_id !== undefined
                  ? member.user_id
                  : index;
          return { ...member, id: memberId };
        });
        setMembers(membersData);
      }
    } catch (err) {
      console.error("Error fetching members:", err);
      setError(err.message || "Failed to fetch members. Please try again.");
      setIsLoading(false);
      return;
    }

    // Fetch invitations (non-blocking — failure doesn't prevent members from showing)
    try {
      const invitationsResponse = await getInvitations(currentBusiness.id);
      if (invitationsResponse.success && invitationsResponse.data) {
        let invitationsData = Array.isArray(invitationsResponse.data)
          ? invitationsResponse.data
          : [invitationsResponse.data];
        invitationsData = invitationsData.map((inv, index) => ({
          ...inv,
          id: inv.id || `${inv.email}-${index}`,
        }));
        setInvitations(invitationsData);
      } else {
        setInvitations([]);
      }
    } catch (invErr) {
      console.error("Error fetching invitations:", invErr);
      setInvitationsError(invErr.message || "Failed to load invitations.");
      setInvitations([]);
    }

    setIsLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [currentBusiness?.id]);

  const handleAddMember = (newMember) => {
    const invitation = {
      id: invitations.length + 1,
      email: newMember.email,
      role: newMember.role,
      invited_by: "You",
      is_used: false,
      expires_at: "Nov 29, 2025 10:00 AM",
      created_at: new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "numeric",
        hour12: true,
      }),
      is_valid: true,
    };
    setInvitations([invitation, ...invitations]);
    setActiveTab("invitations");
  };

  const handleUpdateMember = (updatedMember) => {
    setMembers(
      members.map((m) => (m.id === updatedMember.id ? updatedMember : m)),
    );
    setSelectedMember(null);
  };

  const handleDeleteMember = (memberId) => {
    setMembers(members.filter((m) => m.id !== memberId));
    setSelectedMember(null);
  };

  // Filtered data
  const filteredMembers = members.filter(
    (member) =>
      member.member_full_name
        ?.toLowerCase()
        .includes(searchQuery.toLowerCase()) ||
      member.member_email?.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const filteredInvitations = invitations.filter((invite) =>
    invite.email?.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  // Paginated slices
  const membersTotalPages = Math.ceil(filteredMembers.length / PAGE_SIZE);
  const paginatedMembers = filteredMembers.slice(
    (currentMembersPage - 1) * PAGE_SIZE,
    currentMembersPage * PAGE_SIZE,
  );

  const invitationsTotalPages = Math.ceil(
    filteredInvitations.length / PAGE_SIZE,
  );
  const paginatedInvitations = filteredInvitations.slice(
    (currentInvitationsPage - 1) * PAGE_SIZE,
    currentInvitationsPage * PAGE_SIZE,
  );

  const PaginationBar = ({ currentPage, totalPages, total, setPage }) => {
    const start = total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
    const end = Math.min(currentPage * PAGE_SIZE, total);
    return (
      <div className="flex items-center justify-between px-6 py-3 border-t border-gray-100 bg-gray-50/60">
        <p className="text-sm text-gray-500">
          Showing{" "}
          <span className="font-medium text-gray-700">
            {start}–{end}
          </span>{" "}
          of <span className="font-medium text-gray-700">{total}</span>
        </p>
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-gray-600"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => setPage(page)}
                className={`min-w-[32px] h-8 rounded-lg text-sm font-medium transition-colors ${
                  page === currentPage
                    ? "text-white shadow-sm"
                    : "text-gray-600 hover:bg-gray-200"
                }`}
                style={
                  page === currentPage ? { backgroundColor: "#2D2D7E" } : {}
                }
              >
                {page}
              </button>
            ))}
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-gray-600"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-gradient-to-br from-blue-50 via-white to-blue-50">
      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-6xl mx-auto">
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">
                Team Members
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Manage your team and invitations.
              </p>
            </div>
            {canAddMembers(currentUserRole) ? (
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="px-4 py-2 text-white rounded-md flex items-center gap-2 transition-colors cursor-pointer text-sm font-medium shadow-sm hover:shadow hover:opacity-90"
                style={{ backgroundColor: "#2D2D7E" }}
              >
                <Plus className="h-4 w-4" />
                <span>Invite Member</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 border border-amber-200 rounded-md">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                <span className="text-sm text-amber-700">
                  View only — cannot manage members
                </span>
              </div>
            )}
          </div>

          {/* Tabs */}
          <div className="border-b border-gray-200 mb-6">
            <div className="flex gap-6">
              <button
                onClick={() => setActiveTab("members")}
                className={`pb-3 text-sm font-medium transition-colors relative cursor-pointer ${
                  activeTab === "members"
                    ? "text-gray-900"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                Members
                {members.length > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
                    {members.length}
                  </span>
                )}
                {activeTab === "members" && (
                  <div
                    className="absolute bottom-0 left-0 right-0 h-0.5"
                    style={{ backgroundColor: "#2D2D7E" }}
                  />
                )}
              </button>
              <button
                onClick={() => setActiveTab("invitations")}
                className={`pb-3 text-sm font-medium transition-colors relative cursor-pointer ${
                  activeTab === "invitations"
                    ? "text-gray-900"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                Invitations
                {invitations.length > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
                    {invitations.length}
                  </span>
                )}
                {activeTab === "invitations" && (
                  <div
                    className="absolute bottom-0 left-0 right-0 h-0.5"
                    style={{ backgroundColor: "#2D2D7E" }}
                  />
                )}
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="mb-4">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder={
                  activeTab === "members"
                    ? "Search members..."
                    : "Search invitations..."
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              />
            </div>
          </div>

          {/* Invitations fetch error (non-blocking) */}
          {invitationsError && activeTab === "invitations" && (
            <div className="mb-4 flex items-center justify-between gap-3 p-3 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-red-600 flex-shrink-0" />
                <p className="text-sm text-red-700">{invitationsError}</p>
              </div>
              <button
                onClick={fetchData}
                className="flex items-center gap-1.5 text-sm text-red-600 hover:text-red-800 flex-shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry
              </button>
            </div>
          )}

          {/* Content */}
          {isLoading ? (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <TableSkeleton rows={PAGE_SIZE} />
            </div>
          ) : error ? (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center">
                  <AlertCircle className="h-6 w-6 text-red-500" />
                </div>
                <div>
                  <p className="font-medium text-gray-800 mb-1">
                    Failed to load members
                  </p>
                  <p className="text-sm text-red-600 max-w-sm">{error}</p>
                </div>
                <button
                  onClick={fetchData}
                  className="flex items-center gap-2 px-4 py-2 text-sm text-white rounded-lg hover:opacity-90 transition-all"
                  style={{ backgroundColor: "#2D2D7E" }}
                >
                  <RefreshCw className="w-4 h-4" />
                  Retry
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              {activeTab === "members" ? (
                <>
                  <div className="overflow-x-auto overflow-y-auto max-h-[440px]">
                    <table className="w-full text-left text-sm">
                      <thead className="sticky top-0 z-10 bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="px-6 py-3 font-medium text-gray-500">
                            Name
                          </th>
                          <th className="px-6 py-3 font-medium text-gray-500">
                            Role
                          </th>
                          <th className="px-6 py-3 font-medium text-gray-500">
                            Joined
                          </th>
                          <th className="px-6 py-3 font-medium text-gray-500">
                            Status
                          </th>
                          <th className="px-6 py-3 font-medium text-gray-500 text-right">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {paginatedMembers.length > 0 ? (
                          paginatedMembers.map((member) => (
                            <tr
                              key={member.id}
                              onClick={() => setSelectedMember(member)}
                              className="hover:bg-gray-50/50 transition-colors cursor-pointer"
                            >
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-medium text-xs flex-shrink-0">
                                    {member.member_full_name
                                      ?.split(" ")
                                      .map((n) => n[0])
                                      .join("")
                                      .substring(0, 2)
                                      .toUpperCase() || "?"}
                                  </div>
                                  <div>
                                    <p className="font-medium text-gray-900">
                                      {member.member_full_name}
                                    </p>
                                    <p className="text-xs text-gray-500">
                                      {member.member_email}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <span
                                  className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${getRoleColor(member.role_name)}`}
                                >
                                  {member.role_name}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-gray-500">
                                {member.joined_at}
                              </td>
                              <td className="px-6 py-4">
                                {member.is_active ? (
                                  <span className="inline-flex items-center gap-1.5 text-green-600 text-xs font-medium">
                                    <div className="w-1.5 h-1.5 rounded-full bg-green-600" />{" "}
                                    Active
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 text-gray-500 text-xs font-medium">
                                    <div className="w-1.5 h-1.5 rounded-full bg-gray-400" />{" "}
                                    Inactive
                                  </span>
                                )}
                              </td>
                              <td className="px-6 py-4 text-right">
                                <button className="p-1 hover:bg-gray-100 rounded-md text-gray-400 hover:text-gray-600 transition-colors cursor-pointer">
                                  <MoreHorizontal className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="px-6 py-16 text-center">
                              <div className="flex flex-col items-center gap-3">
                                <Users className="w-10 h-10 text-gray-300" />
                                <p className="text-sm font-medium text-gray-500">
                                  {searchQuery
                                    ? `No members match "${searchQuery}"`
                                    : "No members found"}
                                </p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar
                    currentPage={currentMembersPage}
                    totalPages={membersTotalPages}
                    total={filteredMembers.length}
                    setPage={setCurrentMembersPage}
                  />
                </>
              ) : (
                <>
                  <div className="overflow-x-auto overflow-y-auto max-h-[440px]">
                    <table className="w-full text-left text-sm">
                      <thead className="sticky top-0 z-10 bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="px-6 py-3 font-medium text-gray-500">
                            Email
                          </th>
                          <th className="px-6 py-3 font-medium text-gray-500">
                            Role
                          </th>
                          <th className="px-6 py-3 font-medium text-gray-500">
                            Invited By
                          </th>
                          <th className="px-6 py-3 font-medium text-gray-500">
                            Status
                          </th>
                          <th className="px-6 py-3 font-medium text-gray-500 text-right">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {paginatedInvitations.length > 0 ? (
                          paginatedInvitations.map((invite) => (
                            <tr
                              key={invite.id}
                              onClick={() => setSelectedInvitation(invite)}
                              className="hover:bg-gray-50/50 transition-colors cursor-pointer"
                            >
                              <td className="px-6 py-4 font-medium text-gray-900">
                                {invite.email}
                              </td>
                              <td className="px-6 py-4">
                                <span
                                  className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${getRoleColor(invite.role)}`}
                                >
                                  {invite.role}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-gray-500">
                                {invite.invited_by}
                              </td>
                              <td className="px-6 py-4">
                                {(() => {
                                  const statusInfo =
                                    getInvitationStatus(invite);
                                  return (
                                    <span
                                      className={`inline-flex items-center gap-1.5 ${statusInfo.color} text-xs font-medium`}
                                    >
                                      {statusInfo.status === "accepted" && (
                                        <CheckCircle className="h-3.5 w-3.5" />
                                      )}
                                      {statusInfo.status === "expired" && (
                                        <XCircle className="h-3.5 w-3.5" />
                                      )}
                                      {statusInfo.status === "pending" && (
                                        <Clock className="h-3.5 w-3.5" />
                                      )}
                                      {statusInfo.label}
                                    </span>
                                  );
                                })()}
                              </td>
                              <td className="px-6 py-4 text-right">
                                <button className="p-1 hover:bg-gray-100 rounded-md text-gray-400 hover:text-gray-600 transition-colors cursor-pointer">
                                  <MoreHorizontal className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="px-6 py-16 text-center">
                              <div className="flex flex-col items-center gap-3">
                                <Mail className="w-10 h-10 text-gray-300" />
                                <p className="text-sm font-medium text-gray-500">
                                  {searchQuery
                                    ? `No invitations match "${searchQuery}"`
                                    : "No invitations sent yet"}
                                </p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar
                    currentPage={currentInvitationsPage}
                    totalPages={invitationsTotalPages}
                    total={filteredInvitations.length}
                    setPage={setCurrentInvitationsPage}
                  />
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <AddMemberModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAdd={handleAddMember}
        businessId={currentBusiness?.id}
      />
      <MemberDetailModal
        isOpen={!!selectedMember}
        onClose={() => setSelectedMember(null)}
        member={selectedMember}
        onUpdate={handleUpdateMember}
        onDelete={handleDeleteMember}
        currentUserRole={currentUserRole}
      />
      <InvitationDetailModal
        isOpen={!!selectedInvitation}
        onClose={() => setSelectedInvitation(null)}
        invitation={selectedInvitation}
      />
    </div>
  );
}
