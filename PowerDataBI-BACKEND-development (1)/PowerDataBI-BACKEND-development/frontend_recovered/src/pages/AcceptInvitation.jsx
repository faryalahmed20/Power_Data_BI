import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import invitationService from '../services/invitationService';
import { Loader2, AlertCircle, CheckCircle, XCircle } from 'lucide-react';

/**
 * AcceptInvitation Page
 * Validates invitation token and redirects user accordingly
 */
export default function AcceptInvitation() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [status, setStatus] = useState('validating'); // validating, success, error
    const [message, setMessage] = useState('Validating your invitation...');
    const [invitationData, setInvitationData] = useState(null);

    useEffect(() => {
        const validateInvitation = async () => {
            const token = searchParams.get('token');

            if (!token) {
                setStatus('error');
                setMessage('Invalid invitation link. No token provided.');
                return;
            }

            try {
                const result = await invitationService.validateToken(token);

                if (result.success && result.data.invitation.valid) {
                    // Valid invitation
                    setInvitationData(result.data);

                    if (result.data.user_acc_exists) {
                        // User already has an account - redirect to login
                        setStatus('success');
                        setMessage('You already have an account. Redirecting to login...');
                        setTimeout(() => {
                            navigate('/login', {
                                state: { message: 'You already have an account. Please login to continue.' }
                            });
                        }, 2000);
                    } else {
                        // User doesn't have an account - redirect to signup
                        setStatus('success');
                        setMessage('Invitation valid! Redirecting to signup...');
                        setTimeout(() => {
                            navigate('/signup', {
                                state: {
                                    invitationToken: result.data.token,
                                    invitationEmail: result.data.user_email,
                                }
                            });
                        }, 2000);
                    }
                } else {
                    // Invalid invitation
                    const reason = result.data?.invitation?.reason;
                    setStatus('error');

                    if (reason === 'ALREADY_USED') {
                        setMessage('This invitation has already been used.');
                    } else if (reason === 'EXPIRED') {
                        setMessage('This invitation has expired.');
                    } else {
                        setMessage(result.message || 'This invitation link is invalid.');
                    }
                }
            } catch (error) {
                setStatus('error');
                setMessage('Failed to validate invitation. Please try again.');
                console.error('Invitation validation error:', error);
            }
        };

        validateInvitation();
    }, [searchParams, navigate]);

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full">
                {/* Logo */}
                <div className="flex justify-center mb-6">
                    <div className="w-16 h-16 rounded-xl bg-blue-50 flex items-center justify-center">
                        <img src="/Icon.svg" alt="Power Data BI Logo" className="w-12 h-12" />
                    </div>
                </div>

                {/* Title */}
                <h1 className="text-2xl font-bold text-center mb-2" style={{ color: '#2D2D7E' }}>
                    Invitation Validation
                </h1>

                {/* Status Content */}
                <div className="mt-8">
                    {status === 'validating' && (
                        <div className="flex flex-col items-center gap-4">
                            <Loader2 className="w-12 h-12 animate-spin" style={{ color: '#1EA7DE' }} />
                            <p className="text-gray-600 text-center">{message}</p>
                        </div>
                    )}

                    {status === 'success' && (
                        <div className="flex flex-col items-center gap-4">
                            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
                                <CheckCircle className="w-10 h-10 text-green-600" />
                            </div>
                            <p className="text-gray-700 text-center font-medium">{message}</p>
                        </div>
                    )}

                    {status === 'error' && (
                        <div className="flex flex-col items-center gap-4">
                            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
                                <XCircle className="w-10 h-10 text-red-600" />
                            </div>
                            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                                <div className="flex items-start gap-3">
                                    <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                                    <p className="text-red-800 text-sm">{message}</p>
                                </div>
                            </div>
                            <button
                                onClick={() => navigate('/login')}
                                className="mt-4 px-6 py-2 rounded-lg font-medium text-white transition-all hover:opacity-90"
                                style={{ backgroundColor: '#2D2D7E' }}
                            >
                                Go to Login
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
