/**
 * Passport Configuration
 * Google OAuth 2.0 strategy setup
 */

import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { User } from "../modules/users/user.model.js";
import { getEnv } from "./env.js";

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL } = getEnv();
export const isGoogleOAuthEnabled = Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && GOOGLE_CALLBACK_URL);

if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && GOOGLE_CALLBACK_URL) passport.use(
  new GoogleStrategy(
    {
      clientID: GOOGLE_CLIENT_ID,
      clientSecret: GOOGLE_CLIENT_SECRET,
      callbackURL: GOOGLE_CALLBACK_URL,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Check if user already exists with this Google ID
        let user = await User.findOne({ googleId: profile.id });

        if (user) {
          // User exists — update profile info without triggering pre-save password hook
          const updated = await User.findByIdAndUpdate(
            user._id,
            {
              $set: {
                name: profile.displayName,
                avatar: profile.photos?.[0]?.value || user.avatar,
                isEmailVerified: true,
                lastLoginAt: new Date(),
              },
            },
            { returnDocument: "after" }
          );
          return done(null, updated || user);
        }

        // Check if user exists with the same email
        const existingUser = await User.findOne({ email: profile.emails?.[0]?.value });

        if (existingUser) {
          // Link Google account to existing user without triggering pre-save hook
          const updated = await User.findByIdAndUpdate(
            existingUser._id,
            {
              $set: {
                googleId: profile.id,
                provider: "google",
                providerId: profile.id,
                avatar: profile.photos?.[0]?.value || existingUser.avatar,
                isEmailVerified: true,
                lastLoginAt: new Date(),
              },
            },
            { returnDocument: "after" }
          );
          return done(null, updated || existingUser);
        }

        // Create new user
        user = await User.create({
          email: profile.emails?.[0]?.value,
          name: profile.displayName,
          googleId: profile.id,
          provider: "google",
          providerId: profile.id,
          avatar: profile.photos?.[0]?.value,
          passwordHash: Math.random().toString(36), // Random password for OAuth users
          isEmailVerified: true,
        });

        return done(null, user);
      } catch (error) {
        return done(error as Error, undefined);
      }
    }
  )
);

export default passport;
