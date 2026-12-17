import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Pagination as Root, PaginationContent, PaginationItem } from "@/components/ui/pagination";

export function Pagination({
  total,
  page,
  pageSize,
  href,
}: {
  total: number;
  page: number;
  pageSize: number;
  href: (page: number) => string;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  if (pageCount === 1 && page === 1) return null;
  return (
    <Root className="mt-4 justify-start">
      <PaginationContent className="gap-3 text-sm">
        {page > 1 && (
          <PaginationItem>
            <Button asChild variant="outline">
              <Link href={href(Math.min(page - 1, pageCount))}>
                <ChevronLeft data-icon="inline-start" /> Previous
              </Link>
            </Button>
          </PaginationItem>
        )}
        <PaginationItem className="text-muted-foreground">
          Page {page} of {pageCount}
        </PaginationItem>
        {page < pageCount && (
          <PaginationItem>
            <Button asChild variant="outline">
              <Link href={href(page + 1)}>
                Next <ChevronRight data-icon="inline-end" />
              </Link>
            </Button>
          </PaginationItem>
        )}
      </PaginationContent>
    </Root>
  );
}
