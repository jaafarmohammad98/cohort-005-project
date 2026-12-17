import { Link } from "react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { LessonProgressStatus } from "~/db/schema";
import { formatDuration } from "~/lib/utils";
import { CheckCircle2, Circle, Clock, Pencil, PlayCircle } from "lucide-react";

type Lesson = { id: number; title: string; durationMinutes: number | null };
type Module = { id: number; title: string; lessons: Lesson[] };
type Course = { id: number; slug: string; modules: Module[] };

type LessonAccess = {
  canView: boolean;
  isInstructor: boolean;
  lessonProgressMap: Record<number, string>;
};

const ROW_LINK_CLASS =
  "flex items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-muted";

function LessonDuration({ lesson }: { lesson: Lesson }) {
  return (
    lesson.durationMinutes && (
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        <Clock className="size-3" />
        {formatDuration(lesson.durationMinutes, true, false, false)}
      </span>
    )
  );
}

function LessonStatusIcon({ status }: { status: string | undefined }) {
  if (status === LessonProgressStatus.Completed) {
    return <CheckCircle2 className="size-4 shrink-0 text-green-500" />;
  }
  if (status === LessonProgressStatus.InProgress) {
    return <PlayCircle className="size-4 shrink-0 text-blue-500" />;
  }
  return <Circle className="size-4 shrink-0 text-muted-foreground" />;
}

function LessonRow({
  course,
  lesson,
  access,
}: {
  course: Course;
  lesson: Lesson;
  access: LessonAccess;
}) {
  if (access.isInstructor) {
    return (
      <Link
        to={`/instructor/${course.id}/lessons/${lesson.id}`}
        className={ROW_LINK_CLASS}
      >
        <Pencil className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex-1">{lesson.title}</span>
        <LessonDuration lesson={lesson} />
      </Link>
    );
  }
  if (access.canView) {
    return (
      <Link
        to={`/courses/${course.slug}/lessons/${lesson.id}`}
        className={ROW_LINK_CLASS}
      >
        <LessonStatusIcon status={access.lessonProgressMap[lesson.id]} />
        <span className="flex-1">{lesson.title}</span>
        <LessonDuration lesson={lesson} />
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-3 px-3 py-2 text-sm">
      <Circle className="size-4 shrink-0 text-muted-foreground" />
      <span className="flex-1">{lesson.title}</span>
      <LessonDuration lesson={lesson} />
    </div>
  );
}

function ModuleCard({
  course,
  mod,
  access,
}: {
  course: Course;
  mod: Module;
  access: LessonAccess;
}) {
  return (
    <Card>
      <CardHeader>
        <h3 className="font-semibold">
          <Link
            to={`/courses/${course.slug}/${mod.id}`}
            className="hover:underline"
          >
            {mod.title}
          </Link>
        </h3>
        <p className="text-sm text-muted-foreground">
          {mod.lessons.length} lessons
        </p>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2">
          {mod.lessons.map((lesson) => (
            <li key={lesson.id}>
              <LessonRow course={course} lesson={lesson} access={access} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export function CourseContent({
  course,
  ...access
}: { course: Course } & LessonAccess) {
  return (
    <div>
      <h2 className="mb-4 text-2xl font-bold">Course Content</h2>
      {course.modules.length === 0 ? (
        <p className="text-muted-foreground">
          No content has been added to this course yet.
        </p>
      ) : (
        <div className="space-y-4">
          {course.modules.map((mod) => (
            <ModuleCard
              key={mod.id}
              course={course}
              mod={mod}
              access={access}
            />
          ))}
        </div>
      )}
    </div>
  );
}
