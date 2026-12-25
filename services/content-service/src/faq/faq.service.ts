import { Injectable } from "@nestjs/common";
import { FAQ_SECTIONS, FaqSection } from "./faq.data";

export interface FaqResponse {
  faq: FaqSection[];
}

@Injectable()
export class FaqService {
  getFaq(): FaqResponse {
    return { faq: FAQ_SECTIONS.map((section) => ({ ...section, items: [...section.items] })) };
  }
}
