import { Suspense } from "react";
import CompareClient from "./CompareClient";

export default function ProductComparison() {
  return (
    <Suspense fallback={null}>
      <CompareClient />
    </Suspense>
  );
}

