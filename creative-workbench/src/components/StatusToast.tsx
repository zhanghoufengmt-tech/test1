interface StatusToastProps {
  message: string | null;
}

export default function StatusToast({ message }: StatusToastProps) {
  return message ? <p className="status-toast" role="status">{message}</p> : null;
}
