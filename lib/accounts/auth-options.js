import GoogleProvider from 'next-auth/providers/google';
import GitHubProvider from 'next-auth/providers/github';
import NextAuth from 'next-auth';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { logError, logWarn } from '@/lib/logger';
import { findOrCreateSocialUser } from '@/lib/accounts/social-login';

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId:     process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
    GitHubProvider({
      clientId:     process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    }),
  ],

  secret: process.env.NEXTAUTH_SECRET,

  callbacks: {
    async signIn({ user, account, profile }) {
      try {
        await connectDB();
        const dbUser = await findOrCreateSocialUser({ user, account, profile });
        if (!dbUser) {
          logWarn('auth.oauth_no_verified_email', { provider: account?.provider });
          return false;
        }
        if (dbUser.isActive === false) {
          logWarn('auth.oauth_blocked_inactive', { userId: dbUser._id.toString() });
          return false;
        }

        // Attach to user object for jwt callback
        user.email       = dbUser.email;
        user.mongoId     = dbUser._id.toString();
        user.accountType = dbUser.accountType;
        user.isAdmin     = dbUser.isAdmin || false;
        user.role        = dbUser.role || '';
        return true;
      } catch (err) {
        logError('auth.oauth_signin_error', { message: err.message });
        return false;
      }
    },

    async jwt({ token, user }) {
      if (user) {
        token.mongoId     = user.mongoId;
        token.accountType = user.accountType;
        token.isAdmin     = user.isAdmin;
        token.role        = user.role;
        token.email       = user.email;
        token.loggedInAt  = Date.now(); // Only a real sign-in sets this. Renewing the cookie keeps it.
      }
      if (!token.mongoId && token.email) {
        try {
          await connectDB();
          const dbUser = await User.findOne({ email: token.email }).select('_id accountType isAdmin role');
          if (dbUser) {
            token.mongoId     = dbUser._id.toString();
            token.accountType = dbUser.accountType;
            token.isAdmin     = dbUser.isAdmin || false;
            token.role        = dbUser.role || '';
          }
        } catch (err) {
          logWarn('auth.jwt_refresh_failed', { message: err.message });
        }
      }
      return token;
    },

    async session({ session, token }) {
      if (token && session.user) {
        session.user.mongoId     = token.mongoId;
        session.user.accountType = token.accountType;
        session.user.isAdmin     = token.isAdmin;
        session.user.role        = token.role;
        session.user.loggedInAt  = token.loggedInAt;
      }
      return session;
    },
  },

  pages: {
    signIn: '/login',
    error:  '/login',
  },

  session: { strategy: 'jwt' },
};

export const { handlers, auth, signIn, signOut } = NextAuth(authOptions);
