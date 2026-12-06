function sameId(left, right) {
  const leftId = left?._id ?? left
  const rightId = right?._id ?? right
  return leftId != null && rightId != null && String(leftId) === String(rightId)
}

export function isProjectOwner(project, userId) {
  return sameId(project.owner, userId)
    || project.members?.some((member) => member.role === 'owner' && sameId(member.user, userId)) === true
}
