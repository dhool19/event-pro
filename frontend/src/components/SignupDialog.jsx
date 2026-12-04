import { useEffect, useRef } from "react";
import SignupForm from "./SignUpForm";

export default function SignupDialog({ onDismiss, onRegistered }) {
    const dialogRef = useRef(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog.open) dialog.showModal();
    }, []);

    function dismiss() {
        dialogRef.current.close();
        onDismiss();
    }

    function completeSignup() {
        dialogRef.current.close();
        onRegistered();
    }

    return (
        <dialog
            ref={dialogRef}
            className="signup-dialog"
            aria-label="Create an EventPro account"
            onCancel={(event) => {
                event.preventDefault();
                dismiss();
            }}
        >
            <button
                type="button"
                className="signup-dialog-close"
                aria-label="Close signup"
                onClick={dismiss}
            >
                ×
            </button>

            <SignupForm onBack={dismiss} onRegistered={completeSignup} />
        </dialog>
    );
}