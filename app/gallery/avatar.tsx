import { UserRound } from "lucide-react";
import Image from "next/image";

export function Avatar({ id }: { id: string | null }) {
  return (
    <span className="avatar" aria-hidden="true">
      {id ? <Image src={`/api/photos/${id}`} alt="" width={80} height={80} unoptimized />
        : <UserRound />}
    </span>
  );
}
