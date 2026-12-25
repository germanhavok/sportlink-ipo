import { Controller, Get } from "@nestjs/common";
import { FaqService } from "./faq.service";

@Controller("api/v1")
export class FaqController {
  constructor(private readonly faqService: FaqService) {}

  @Get("faq")
  getFaq() {
    return this.faqService.getFaq();
  }
}
