// -------------------------------------------------------------------------------------------------
// External dependencies
// -------------------------------------------------------------------------------------------------
import express from 'express'

// -------------------------------------------------------------------------------------------------
// Internal dependencies
// -------------------------------------------------------------------------------------------------
import {
  authenticateThroughAuthenticator,
  getOAuth2AuthenticatorIcon,
  getOAuth2Authenticators,
  handleOAuth2Callback,
  refreshToken,
  validateOAuth2Token,
} from '../controllers/oauth2Controller.js'
import { expressErrorHandler } from '../controllers/errorHandler.js'

// -------------------------------------------------------------------------------------------------
// Routing
// -------------------------------------------------------------------------------------------------
export const oauth2Api = new express.Router()

oauth2Api.get('/oauth2/authenticators', getOAuth2Authenticators)
oauth2Api.get('/oauth2/authenticators/:authenticatorName', authenticateThroughAuthenticator)
oauth2Api.get('/oauth2/authenticators/icons/:authenticatorName', getOAuth2AuthenticatorIcon)
oauth2Api.get('/login/oauth2/code/', handleOAuth2Callback)
oauth2Api.post('/oauth2/validate-token', validateOAuth2Token)
oauth2Api.post('/oauth2/refresh-token', refreshToken)
oauth2Api.use((err, req, reply, next) => expressErrorHandler(err, req, reply, next))
