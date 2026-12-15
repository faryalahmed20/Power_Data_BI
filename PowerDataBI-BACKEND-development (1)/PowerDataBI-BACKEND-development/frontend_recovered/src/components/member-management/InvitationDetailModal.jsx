import { useState, useEffect, useContext } from "react";
import { X, Mail, User, Calendar, Clock, CheckCircle, Trash2, Loader2 } from "lucide-react";
import { getInvitationStatus } from "../../utils/rolePermissions";
import { getInvitationDetails } from "../../services/memberService";
import { BusinessContext } from "../../pages/MainHome";

export default function InvitationDetailModal({ isOpen, onClose, invitation, onDelete }) {
  const { currentBusiness } = useContext(BusinessContext);
  const [invitationDetails, setInvitationDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // Fetch invitation details when modal opens
  useEffect(() => {
    if (isOpen && invitation && currentBusiness) {
      const fetchInvitationDetails = async () => {
        setIsLoading(true);
        try {
          const response = await getInvitationDetails(currentBusiness.id, invitation.id);
          console.log("Invitation details response:", response);
          
          // Handle the response
          if (response.success && response.data) {
            setInvitationDetails(response.data);
          }
        } catch (error) {
          console.error("Error fetching invitation details:", error);
          // Fallback to the invitation prop data
          setInvitationDetails(invitation);
        } finally {
          setIsLoading(false);
        }
      };

      fetchInvitationDetails();
    }
  }, [isOpen, invitation, currentBusiness]);

  if (!isOpen || !invitation) return null;

  const displayInvitation = invitationDetails || invitation;
  const statusInfo = getInvitationStatus(displayInvitation);

  const handleDelete = () => {
    if (onDelete) {
      onDelete(invitation.id);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">Invitation Details</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 text-blue-600 animate-spin" />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
                  <Mail className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-gray-900">{displayInvitation.email}</h3>
                  <p className="text-sm text-gray-500">Invited as {displayInvitation.role}</p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <User className="h-4 w-4 text-gray-400" />
                    Invited By
                  </div>
                  <span className="text-sm font-medium text-gray-900">{displayInvitation.invited_by || 'N/A'}</span>
                </div>

                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Calendar className="h-4 w-4 text-gray-400" />
                    Sent On
                  </div>
                  <span className="text-sm font-medium text-gray-900">{displayInvitation.created_at || 'N/A'}</span>
                </div>

                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Clock className="h-4 w-4 text-gray-400" />
                    Expires On
                  </div>
                  <span className="text-sm font-medium text-gray-900">{displayInvitation.expires_at || 'N/A'}</span>
                </div>

                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <CheckCircle className="h-4 w-4 text-gray-400" />
                    Status
                  </div>
                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-opacity-10 ${statusInfo.color}`}>
                    {statusInfo.label}
                  </span>
                </div>
              </div>
            </>
          )}

          <div className="pt-2">
            <button
              onClick={handleDelete}
              className="w-full px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-red-200 cursor-pointer flex items-center justify-center gap-2"
            >
              <Trash2 className="h-4 w-4" />
              Delete Invitation
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
