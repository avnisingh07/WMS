export const getStatusStyle = (status: string) => {
  const styles: Record<string, string> = {
    COMPLETED: "bg-green-100 text-green-700",
    FAILED: "bg-red-100 text-red-700",
    PENDING: "bg-yellow-100 text-yellow-700",
    IN_PROGRESS: "bg-blue-100 text-blue-700",
  };
  return styles[status] || "bg-gray-100 text-gray-700";
};

export const getStatusDotClass = (status: string) => {
  const styles: Record<string, string> = {
    COMPLETED: "bg-green-500",
    FAILED: "bg-red-500",
    PENDING: "bg-yellow-500",
    IN_PROGRESS: "bg-blue-500",
  };
  return styles[status] || "bg-gray-400";
};