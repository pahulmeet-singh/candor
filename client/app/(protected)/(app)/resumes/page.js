'use client';

import { ErrorState } from '@/components/common/ErrorState';
import { LoadingState } from '@/components/common/LoadingState';
import { PageHeader } from '@/components/common/PageHeader';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ResumeList } from '@/components/resume/ResumeList';
import { ResumeUploader } from '@/components/resume/ResumeUploader';
import { useResumes } from '@/hooks/useResumes';
import { MAX_RESUMES } from '@/validation/resumeSchemas';

export default function ResumesPage() {
  useDocumentTitle('Resumes');
  const { data: resumes, isPending, error, refetch } = useResumes();

  return (
    <>
      <PageHeader title="Resumes" description={`Keep up to ${MAX_RESUMES} PDF resumes here and attach one when you book. Files are private to your account.`} />
      {/* Full width: upload on the left, your resumes on the right; one column on smaller screens */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10">
        <div className="lg:sticky lg:top-8">
          <ResumeUploader count={resumes?.length ?? 0} />
        </div>
        <section aria-labelledby="your-resumes">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="your-resumes" className="font-display text-xl font-semibold">
              Your resumes
            </h2>
            {resumes && (
              <span className="tabular text-sm text-muted-foreground">
                {resumes.length} of {MAX_RESUMES}
              </span>
            )}
          </div>
          {isPending ? <LoadingState rows={2} label="Loading resumes" /> : error ? <ErrorState error={error} onRetry={refetch} /> : <ResumeList resumes={resumes} />}
        </section>
      </div>
    </>
  );
}
