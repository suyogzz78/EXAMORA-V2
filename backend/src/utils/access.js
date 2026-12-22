// Admins can reach any session; students only their own.
export const sessionFilter = (req, id) =>
  req.user.role === 'admin' ? { _id: id } : { _id: id, student: req.user._id };

// Students must never receive answer keys.
export const stripAnswers = (exam) => {
  const obj = exam?.toObject ? exam.toObject() : exam;
  if (!obj?.questions) return obj;
  obj.questions = obj.questions.map(({ correctOption, ...q }) => q);
  return obj;
};
