import type { IAuthServicePaths, IAuthServiceSchemas } from '../../authServiceSchemas';

export type IRecommendation = IAuthServiceSchemas['RecommendationDto'];
export type IRecommendationReason = IAuthServiceSchemas['RecommendationReasonDto'];
export type IRecommendedEvent = IRecommendation['event'];
export type IFeedbackType = IAuthServiceSchemas['FeedbackType'];
export type IFeedbackReason = IAuthServiceSchemas['FeedbackReason'];
export type ICreateFeedback = IAuthServiceSchemas['CreateFeedbackDto'];

export type IGetRecommendedEventsQuery = NonNullable<
  IAuthServicePaths['/api/v1/recommendations/events']['get']['parameters']['query']
>;
