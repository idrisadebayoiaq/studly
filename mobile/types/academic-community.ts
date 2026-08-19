export type AcademicSpaceScope =
  | 'institution'
  | 'faculty'
  | 'department'
  | 'programme'
  | 'course';

export type AcademicSpaceRole = 'member' | 'moderator' | 'admin';

export type AcademicSpaceMembership = {
  id: string;
  academic_space_id: string;
  user_id: string;
  role: AcademicSpaceRole;
  joined_at: string;
};

export type AcademicSpace = {
  id: string;
  name: string;
  description: string | null;
  scope_type: AcademicSpaceScope;
  scope_id: string | null;
  course_offering_id: string | null;
  created_by: string | null;
  is_official: boolean;
  created_at: string;
  updated_at: string;
  member_count?: number;
  membership?: AcademicSpaceMembership | null;
};

export type AcademicDiscussionAuthor = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
};

export type AcademicDiscussion = {
  id: string;
  academic_space_id: string;
  author_id: string;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
  author?: AcademicDiscussionAuthor | null;
};

export type CreateAcademicDiscussionInput = {
  academicSpaceId: string;
  title: string;
  body: string;
};
