import { createFileRoute, redirect } from "@tanstack/react-router";

/** Billing now lives on Home; this keeps old links working. */
export const Route = createFileRoute("/_authenticated/shop/$type_/bill")({
  beforeLoad: ({ params }) => { throw redirect({ to: "/shop/$type", params: { type: params.type }, replace: true }); },
});
