import { useState, useEffect } from "react";
import { X, Loader2, AlertCircle } from "lucide-react";
import { sendInvitation } from "../../services/memberService";
import { getRoles } from "../../services/userService";

// Map role names to role IDs - will be updated from API
const roleIdMap = {
  owner: 1,
  partner: 3,
  analyst: 4,
};

export default function AddMemberModal({ isOpen, onClose, onAdd, businessId }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [roles, setRoles] = useState([]);
  const [isLoadingRoles, setIsLoadingRoles] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Fetch roles when modal opens
  useEffect(() => {
    if (isOpen) {
      const fetchRoles = async () => {
        setIsLoadingRoles(true);
        try {
          const response = await getRoles();
          if (response.success && response.data) {
            setRoles(response.data);
            // Set default role to first available or owner
            const defaultRole = response.data.find(r => r.group === 'owner') || response.data[0];
            setRole(defaultRole.id.toString());
          }
        } catch (err) {
          console.error("Error fetching roles:", err);
          setError("Failed to load roles. Please try again.");
        } finally {
          setIsLoadingRoles(false);
        }
      };
      fetchRoles();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    
    try {
      const roleId = parseInt(role);
      const response = await sendInvitation(businessId, email, roleId);
      
      if (response.success) {
        // Get role name for display
        const selectedRole = roles.find(r => r.id === roleId);
        // Call the onAdd handler with the response data
        onAdd({ 
          email, 
          role: selectedRole?.group || 'member',
          invitation_id: response.data.invitation_id,
          token: response.data.token
        });
        onClose();
        setEmail("");
        setRole(roles.length > 0 ? roles[0].id.toString() : "");
        setError(null);
      } else {
        setError(response.message || "Failed to send invitation");
      }
    } catch (err) {
      console.error("Error sending invitation:", err);
      setError(err.response?.data?.message || err.message || "Failed to send invitation. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">Invite Member</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all disabled:bg-gray-50 disabled:text-gray-500"
              placeholder="colleague@company.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Role
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              disabled={isSubmitting || isLoadingRoles || roles.length === 0}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white disabled:bg-gray-50 disabled:text-gray-500"
            >
              {isLoadingRoles ? (
                <option>Loading roles...</option>
              ) : roles.length === 0 ? (
                <option>No roles available</option>
              ) : (
                roles.map((roleOption) => (
                  <option key={roleOption.id} value={roleOption.id}>
                    {roleOption.group.charAt(0).toUpperCase() + roleOption.group.slice(1)}
                  </option>
                ))
              )}
            </select>
            <p className="mt-1.5 text-xs text-gray-500">
              Select the access level for this user.
            </p>
          </div>

          <div className="pt-4 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !email}
              className="px-4 py-2 text-sm font-medium text-white rounded-lg shadow-sm hover:shadow hover:opacity-90 transition-all flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
              style={{backgroundColor: '#2D2D7E'}}
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting ? "Sending..." : "Send Invitation"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

