export interface Report {
  report_id: string
  resource_id?: string
  resource_title: string
  submission_date: string
  method: string
  version: string
  integration_status: string
  comment?: string
  integration_errors?: IntegrationError[]
}

export interface IntegrationError {
  error_code: string
  error_message: string
  _id: string
}
