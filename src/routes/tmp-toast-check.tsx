import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/** Temporary presentation sample used only to check toast and dialog styling. */
export const Route = createFileRoute("/tmp-toast-check")({
  head: () => ({ meta: [{ title: "tmp" }], links: [] }),
  component: () => (
    <div className="flex flex-col gap-4 p-6">
      <Button onClick={() => toast.success("Saved", { description: "Your changes are stored." })}>
        Success
      </Button>
      <Button onClick={() => toast.error("Could not save", { description: "Try again." })}>
        Error
      </Button>
      <Button onClick={() => toast.warning("Power is low", { description: "Check the charger." })}>
        Warning
      </Button>
      <Button onClick={() => toast.info("Still processing")}>Info</Button>
      <Button onClick={() => toast("Plain message")}>Plain</Button>
      <Button onClick={() => toast.success("Done", { action: { label: "Undo", onClick: () => {} } })}>
        With action
      </Button>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline">Open dialog</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
            <AlertDialogDescription>
              The driver will be told the slot is free again. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction>Yes, cancel it</AlertDialogAction>
            <AlertDialogCancel>Keep booking</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  ),
});
