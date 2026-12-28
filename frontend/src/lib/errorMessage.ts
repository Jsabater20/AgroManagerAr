function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null
    ? value as Record<string, unknown>
    : undefined;
}

export function getErrorMessage(error: unknown, fallback: string): string {
  const errorRecord = asRecord(error);
  const response = asRecord(errorRecord?.response);
  const data = asRecord(response?.data);
  const responseMessage = data?.message;

  if (typeof responseMessage === 'string' && responseMessage) {
    return responseMessage;
  }
  if (Array.isArray(responseMessage)) {
    const firstMessage = responseMessage.find(
      (message): message is string => typeof message === 'string' && message.length > 0,
    );
    if (firstMessage) return firstMessage;
  }

  const message = errorRecord?.message;
  return typeof message === 'string' && message ? message : fallback;
}
