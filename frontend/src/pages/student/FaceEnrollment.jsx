import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { PageHeader } from '../../components/layout/AppShell.jsx';
import GuidedCapture from '../../components/proctoring/GuidedCapture.jsx';
import Button from '../../components/ui/Button.jsx';
import useWebcam from '../../hooks/useWebcam.js';
import { authAPI } from '../../api/services.js';
import { errorMessage } from '../../api/client.js';
import { useAuthStore } from '../../store/authStore.js';
import { toast } from '../../store/toastStore.js';
import { formatDateTime } from '../../lib/format.js';

const ENROLL_POSES = ['straight', 'left', 'right', 'straight', 'tilt'];

function Registered({ at }) {
  return (
    <div className="panel flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
      <CheckCircle2 className="h-10 w-10 shrink-0 text-ok" aria-hidden="true" />
      <div className="flex-1">
        <p className="font-semibold">Your face is registered</p>
        <p className="text-sm text-muted">
          Registered {formatDateTime(at)}. If your appearance has changed a lot, ask your instructor to reset it so you can register again.
        </p>
      </div>
      <Button to="/student" variant="secondary">Back to my exams</Button>
    </div>
  );
}

function Enroll() {
  const cam = useWebcam();
  const navigate = useNavigate();
  const markFaceRegistered = useAuthStore((s) => s.markFaceRegistered);

  const submit = useCallback(
    async (frames) => {
      try {
        await authAPI.registerFace(frames);
      } catch (err) {
        throw new Error(errorMessage(err, 'We could not register your face. Try again.'));
      }
      markFaceRegistered();
      toast('success', 'Face registered', 'You can now start your exams.');
      setTimeout(() => navigate('/student', { replace: true }), 900);
    },
    [markFaceRegistered, navigate]
  );

  return <GuidedCapture cam={cam} poses={ENROLL_POSES} onComplete={submit} submitLabel="Registering your face" />;
}

export default function FaceEnrollment() {
  const user = useAuthStore((s) => s.user);
  return (
    <>
      <PageHeader
        title="Register your face"
        description="We'll take five photos while you follow the prompts. At exam time you'll repeat a shorter version so we know it's you."
      />
      {user?.faceRegisteredAt ? <Registered at={user.faceRegisteredAt} /> : <Enroll />}
    </>
  );
}
