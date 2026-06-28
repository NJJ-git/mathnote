import type { PrismaClient } from '@prisma/client';
import type { AuthenticatedUser } from '../middleware/auth';

export const canAccessStudent = async (
  user: AuthenticatedUser,
  studentId: string,
  prisma: PrismaClient
): Promise<boolean> => {
  if (user.role === 'ADMIN') {
    return true;
  }

  if (user.role === 'STUDENT') {
    return user.studentId === studentId;
  }

  if (user.role === 'PARENT') {
    const count = await prisma.parentStudent.count({
      where: {
        parentUserId: user.id,
        studentId
      }
    });

    return count > 0;
  }

  const count = await prisma.classStudent.count({
    where: {
      studentId,
      classRoom: {
        teacherClasses: {
          some: {
            teacherUserId: user.id
          }
        }
      }
    }
  });

  return count > 0;
};

export const canAccessNotice = async (
  user: AuthenticatedUser,
  noticeId: string,
  prisma: PrismaClient
): Promise<boolean> => {
  if (user.role === 'ADMIN') {
    return true;
  }

  if (user.role === 'TEACHER') {
    const count = await prisma.notice.count({
      where: {
        id: noticeId,
        OR: [
          { authorUserId: user.id },
          {
            status: 'PUBLISHED',
            OR: [
              {
                targetClasses: {
                  some: {
                    classRoom: {
                      teacherClasses: {
                        some: {
                          teacherUserId: user.id
                        }
                      }
                    }
                  }
                }
              },
              {
                targetStudents: {
                  some: {
                    student: {
                      classStudents: {
                        some: {
                          classRoom: {
                            teacherClasses: {
                              some: {
                                teacherUserId: user.id
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            ]
          }
        ]
      }
    });

    return count > 0;
  }

  if (user.role === 'STUDENT') {
    if (!user.studentId) {
      return false;
    }

    const count = await prisma.notice.count({
      where: {
        id: noticeId,
        status: 'PUBLISHED',
        OR: [
          {
            targetStudents: {
              some: {
                studentId: user.studentId
              }
            }
          },
          {
            targetClasses: {
              some: {
                classRoom: {
                  classStudents: {
                    some: {
                      studentId: user.studentId
                    }
                  }
                }
              }
            }
          }
        ]
      }
    });

    return count > 0;
  }

  const count = await prisma.notice.count({
    where: {
      id: noticeId,
      status: 'PUBLISHED',
      OR: [
        {
          targetStudents: {
            some: {
              student: {
                parentStudents: {
                  some: {
                    parentUserId: user.id
                  }
                }
              }
            }
          }
        },
        {
          targetClasses: {
            some: {
              classRoom: {
                classStudents: {
                  some: {
                    student: {
                      parentStudents: {
                        some: {
                          parentUserId: user.id
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      ]
    }
  });

  return count > 0;
};

export const canAccessCounseling = async (
  user: AuthenticatedUser,
  studentId: string,
  prisma: PrismaClient
): Promise<boolean> => {
  if (user.role === 'ADMIN') {
    return true;
  }

  if (user.role === 'STUDENT') {
    return user.studentId === studentId;
  }

  if (user.role === 'TEACHER') {
    const count = await prisma.classStudent.count({
      where: {
        studentId,
        classRoom: {
          teacherClasses: {
            some: { teacherUserId: user.id }
          }
        }
      }
    });
    return count > 0;
  }

  return false;
};
