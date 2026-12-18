// Same regexes as the catalog
export const EMAIL_PATTERN = String.raw`^([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)@((\[\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\])|(([a-zA-Z\-\d]+\.)+[a-zA-Z]{2,}))$`
export const URL_PATTERN = String.raw`^(https?|ftp):\/\/([\w-]+(\.[\w-]+)+|(:\d+)?)(([\w.,@?^=%:\/~+#-]|&amp;)*([\w@?^=%\/~+#-]|&amp;))?$`
export const PHONE_PATTERN = String.raw`^(?:\d[\s.-]?){9}\d$`
