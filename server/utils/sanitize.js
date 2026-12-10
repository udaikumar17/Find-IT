/**
 * Sanitizes text input to prevent HTML injection and normalizes whitespace.
 */
export function cleanText(value, maxLength = 1000) {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Masks sensitive personal details (e.g. long numeric sequences like ID numbers)
 * in public item listings while keeping safe summary descriptors.
 */
export function maskSensitiveTokens(text) {
  if (!text) return '';
  return String(text).replace(/\b\d{5,}\b/g, (digits) => {
    const tail = digits.slice(-2);
    return `${'*'.repeat(Math.max(3, digits.length - 2))}${tail}`;
  });
}

/**
 * Strips private fields from LostItem before returning to non-owners/non-admins.
 */
export function serializeLostItem(doc, requester) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const ownerId = obj.userId?._id ? obj.userId._id.toString() : obj.userId?.toString();
  const isPrivileged =
    requester &&
    (requester.role === 'admin' || requester._id?.toString() === ownerId);

  if (!isPrivileged) {
    delete obj.privateVerificationFacts;
    obj.description = maskSensitiveTokens(obj.description);
  }
  return obj;
}

/**
 * Strips private characteristics from FoundItem before returning publicly.
 * Finders and admins may view their own privateCharacteristics,
 * while other students never see privateCharacteristics or unmasked ID numbers.
 */
export function serializeFoundItem(doc, requester) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const finderId = obj.finderId?._id
    ? obj.finderId._id.toString()
    : obj.finderId?.toString();
  const isPrivileged =
    requester &&
    (requester.role === 'admin' || requester._id?.toString() === finderId);

  if (!isPrivileged) {
    delete obj.privateCharacteristics;
    obj.description = maskSensitiveTokens(obj.description);
    if (obj.finderId && typeof obj.finderId === 'object') {
      obj.finderId = {
        _id: obj.finderId._id,
        name: 'Verified Campus Finder',
        department: obj.finderId.department,
      };
    }
  }
  return obj;
}

/**
 * Serializes a Claim safely, never exposing expectedHint or raw verification answers
 * to unauthorized parties, and never exposing expectedHint to claimants.
 */
export function serializeClaim(doc, requester) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const isAdmin = requester?.role === 'admin';

  if (!isAdmin && Array.isArray(obj.verificationQuestions)) {
    obj.verificationQuestions = obj.verificationQuestions.map((q) => ({
      questionId: q.questionId,
      prompt: q.prompt,
      topic: q.topic,
    }));
  }
  return obj;
}
