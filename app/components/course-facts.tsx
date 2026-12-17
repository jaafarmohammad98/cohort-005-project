import { BookOpen, Clock } from "lucide-react";
import { UserAvatar } from "~/components/user-avatar";
import { formatDuration } from "~/lib/utils";

/** Lessons, total running time and instructor, under the sidebar card. */
export function CourseFacts({
  course,
  lessonCount,
  totalDuration,
}: {
  course: {
    instructorName: string;
    instructorAvatarUrl: string | null;
    instructorBio: string | null;
  };
  lessonCount: number;
  totalDuration: number;
}) {
  return (
    <div className="space-y-2 pt-2 text-sm text-muted-foreground">
      <div className="flex items-center gap-2">
        <BookOpen className="size-4" />
        <span>{lessonCount} lessons</span>
      </div>
      <div className="flex items-center gap-2">
        <Clock className="size-4" />
        <span>{formatDuration(totalDuration, true, false, false)} total</span>
      </div>
      <div className="flex items-center gap-2">
        <UserAvatar
          name={course.instructorName}
          avatarUrl={course.instructorAvatarUrl}
          className="size-5"
        />
        <span>Taught by {course.instructorName}</span>
      </div>
      {course.instructorBio && (
        <p className="mt-2 text-xs leading-relaxed">{course.instructorBio}</p>
      )}
    </div>
  );
}
